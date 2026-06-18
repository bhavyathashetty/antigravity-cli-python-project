# BigQuery Release Pulse 🚀

A premium, modern web dashboard for tracking Google Cloud BigQuery Release Notes, with advanced sorting, keyword searching, category filtering, and direct sharing to X (formerly Twitter) via a custom tweet composer.

## ✨ Features

- **Granular Updates Parsing**: Google's BigQuery release feed bundles all updates for a single day into one XML entry. This application automatically parses and splits these entries by headers (`<h3>` tags) into distinct, self-contained update cards (Features, Fixes, Deprecations, Announcements).
- **Aesthetic UI/UX**: Designed with a responsive, glassmorphic dark-theme-first appearance, featuring custom *Outfit* and *Plus Jakarta Sans* typography.
- **Dynamic Stats & Filters**: Track feed statistics at a glance. Filter updates by category (Features, Fixes, Deprecations, Updates, General) by clicking the statistics cards or using the drop-downs.
- **Interactive Search**: Real-time fuzzy keyword search that filters titles and body contents dynamically.
- **Light / Dark Mode**: Seamless toggle preserving your preference using browser local storage.
- **Loading Skeletons**: Modern content placeholders are shown during data fetches to provide instant feedback.
- **Custom Tweet Composer Modal**: Select any update to tweet. It populates a preview modal with a custom character counter (280-char limit), progress bar, and template, and opens X with one click.
- **Caching Mechanism**: Local API caching reduces network requests to Google Cloud feeds and ensures rapid page loads.

---

## 🛠️ Technology Stack

- **Backend**: Python Flask, Requests, Feedparser, BeautifulSoup4
- **Frontend**: Vanilla HTML5, Vanilla CSS3 (Custom Variables, Keyframe Animations), Vanilla ES6 JavaScript
- **Icons**: FontAwesome 6

---

## 📂 Project Structure

```text
├── app.py                  # Flask backend server & XML parser
├── requirements.txt        # Python dependencies
├── README.md               # Project documentation
├── templates/
│   └── index.html          # Frontend HTML layout
└── static/
    ├── css/
    │   └── style.css       # Core styles (HSL design tokens & themes)
    └── js/
        └── app.js          # Interactive dashboard logic & modal management
```

---

## 🚀 Getting Started

### Prerequisites

Make sure you have Python 3.9+ installed on your local machine.

### Installation

1. **Clone or navigate** to the project directory:
   ```bash
   cd /Users/Bhavyatha/Desktop/agy-cli-project
   ```

2. **Create and activate a virtual environment** (recommended):
   ```bash
   python3 -m venv venv
   source venv/bin/activate
   ```

3. **Install the dependencies**:
   ```bash
   pip install -r requirements.txt
   ```

---

## 🖥️ Usage

1. **Start the Flask development server**:
   ```bash
   python app.py
   ```

2. **Open your browser** and visit:
   [http://127.0.0.1:8080](http://127.0.0.1:8080)

3. **Explore the Release Notes**:
   - Use the **Refresh** button to pull live updates from the official feed.
   - Click any **Stat Card** (Features, Fixes, etc.) to filter the stream.
   - Click the checkmark selection box or direct **Tweet** button to open the composer, customize the draft, and post on X.
