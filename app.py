import datetime
import re
import html
from flask import Flask, jsonify, render_template, request
import requests
import feedparser
from bs4 import BeautifulSoup

app = Flask(__name__)

# Simple cache structure
cache = {
    "data": None,
    "last_fetched": None
}
CACHE_DURATION = datetime.timedelta(hours=1)
FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"

def clean_html_to_text(html_content):
    """Converts HTML content to clean plain text."""
    if not html_content:
        return ""
    # Parse with BeautifulSoup
    soup = BeautifulSoup(html_content, "html.parser")
    # Replace linebreaks
    for br in soup.find_all("br"):
        br.replace_with("\n")
    for p in soup.find_all("p"):
        p.insert_after("\n")
    
    text = soup.get_text()
    # Normalize whitespaces
    text = re.sub(r'\n+', '\n', text)
    text = re.sub(r'[ \t]+', ' ', text)
    return text.strip()

def detect_type(title, content_text):
    """Detects the category of the release note (e.g. Feature, Fix, Deprecation, General)."""
    text = (title + " " + content_text).lower()
    if any(word in text for word in ["deprecate", "deprecation", "retired", "end of support"]):
        return "Deprecation"
    if any(word in text for word in ["fix", "bug", "resolved", "issue"]):
        return "Fix"
    if any(word in text for word in ["feature", "new", "support for", "introduce", "add"]):
        return "Feature"
    if any(word in text for word in ["change", "update", "modify", "improve"]):
        return "Update"
    return "General"

def extract_first_sentence(text):
    """Extracts the first sentence of a text block to serve as a descriptive title."""
    if not text:
        return ""
    # Clean up linebreaks and double spaces
    text_clean = text.replace('\n', ' ').strip()
    text_clean = re.sub(r'\s+', ' ', text_clean)
    
    # Split by sentence ending punctuation followed by space
    match = re.split(r'(?<=[.!?])\s+', text_clean, maxsplit=1)
    first = match[0]
    
    # Fallback if first sentence is too short or trivial
    if len(first) < 15 and len(text_clean) > len(first):
        return text_clean[:100] + "..."
        
    # Cap title length nicely
    if len(first) > 100:
        truncated = first[:100]
        last_space = truncated.rfind(' ')
        if last_space > 50:
            return truncated[:last_space] + "..."
        return truncated + "..."
    return first

def map_update_type(raw_type):
    """Maps feed raw types to standard app category types."""
    t = raw_type.lower().strip()
    if "deprecation" in t or "deprecate" in t:
        return "Deprecation"
    if "issue" in t or "bug" in t or "fix" in t:
        return "Fix"
    if "feature" in t:
        return "Feature"
    if "announcement" in t:
        return "General"
    return "Update"

def fetch_and_parse_feed():
    headers = {
        "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
    }
    response = requests.get(FEED_URL, headers=headers, timeout=15)
    response.raise_for_status()
    
    # Parse feed
    feed = feedparser.parse(response.text)
    
    notes = []
    for entry in feed.entries:
        # Get content
        content_html = ""
        if "content" in entry:
            content_html = entry.content[0].value
        elif "summary" in entry:
            content_html = entry.summary
            
        # Format date
        date_str = ""
        if "published_parsed" in entry and entry.published_parsed:
            date_str = datetime.datetime(*entry.published_parsed[:6]).strftime("%Y-%m-%d")
        elif "updated_parsed" in entry and entry.updated_parsed:
            date_str = datetime.datetime(*entry.updated_parsed[:6]).strftime("%Y-%m-%d")
        elif "updated" in entry:
            # Try parsing iso string
            try:
                date_str = entry.updated[:10]
            except:
                date_str = entry.updated
        elif "published" in entry:
            try:
                date_str = entry.published[:10]
            except:
                date_str = entry.published
        else:
            date_str = entry.title
            
        link = entry.link if "link" in entry else "https://cloud.google.com/bigquery/docs/release-notes"
        entry_id = entry.id if "id" in entry else link

        soup = BeautifulSoup(content_html, "html.parser")
        h3s = soup.find_all('h3')
        
        if not h3s:
            # Fallback for single update without H3 structures
            clean_text = clean_html_to_text(content_html)
            title = extract_first_sentence(clean_text) or f"Update for {entry.title}"
            update_type = detect_type(entry.title, clean_text)
            
            notes.append({
                "id": entry_id,
                "title": title,
                "date": date_str,
                "link": link,
                "content_html": content_html,
                "content_text": clean_text,
                "type": update_type
            })
        else:
            # Process each H3 block as an individual note
            for idx, h3 in enumerate(h3s):
                raw_type = h3.get_text().strip()
                update_type = map_update_type(raw_type)
                
                # Gather siblings until next h3
                sibling = h3.next_sibling
                sibling_html = []
                while sibling and sibling.name != 'h3':
                    if sibling.name:
                        sibling_html.append(str(sibling))
                    elif isinstance(sibling, str) and sibling.strip():
                        sibling_html.append(sibling.strip())
                    sibling = sibling.next_sibling
                    
                sub_html = "".join(sibling_html)
                clean_text = clean_html_to_text(sub_html)
                
                title = extract_first_sentence(clean_text)
                if not title:
                    title = f"BigQuery Update: {update_type} ({date_str})"
                    
                # Create a unique ID for each sub-note
                sub_id = f"{entry_id}#sub-{idx}"
                
                notes.append({
                    "id": sub_id,
                    "title": title,
                    "date": date_str,
                    "link": f"{link}#{raw_type.replace(' ', '_')}_{date_str.replace('-', '_')}",
                    "content_html": sub_html,
                    "content_text": clean_text,
                    "type": update_type
                })
                
    return notes


@app.route("/")
def index():
    return render_template("index.html")

@app.route("/api/release-notes")
def get_release_notes():
    force_refresh = request.args.get("refresh", "").lower() == "true"
    now = datetime.datetime.now()
    
    if (
        force_refresh or 
        not cache["data"] or 
        not cache["last_fetched"] or 
        (now - cache["last_fetched"]) > CACHE_DURATION
    ):
        try:
            notes = fetch_and_parse_feed()
            cache["data"] = notes
            cache["last_fetched"] = now
            return jsonify({
                "status": "success",
                "source": "network",
                "fetched_at": now.isoformat(),
                "notes": notes
            })
        except Exception as e:
            # Fallback to cache if request fails
            if cache["data"]:
                return jsonify({
                    "status": "partial_success",
                    "source": "cache_fallback",
                    "error": str(e),
                    "fetched_at": cache["last_fetched"].isoformat(),
                    "notes": cache["data"]
                })
            return jsonify({
                "status": "error",
                "message": f"Failed to fetch feed: {str(e)}"
            }), 500
            
    return jsonify({
        "status": "success",
        "source": "cache",
        "fetched_at": cache["last_fetched"].isoformat(),
        "notes": cache["data"]
    })

if __name__ == "__main__":
    app.run(debug=True, port=8080)
