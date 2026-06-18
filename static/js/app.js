// State Management
let releaseNotes = [];
let filteredNotes = [];
let activeTypeFilter = 'All';
let currentSortOrder = 'newest';
let selectedNoteId = null;

// DOM Elements
const notesContainer = document.getElementById('notes-container');
const loadingSkeleton = document.getElementById('loading-skeleton');
const errorState = document.getElementById('error-state');
const errorMessage = document.getElementById('error-message');
const emptyState = document.getElementById('empty-state');

const refreshBtn = document.getElementById('refresh-btn');
const retryBtn = document.getElementById('retry-btn');
const themeToggle = document.getElementById('theme-toggle');
const searchInput = document.getElementById('search-input');
const clearSearchBtn = document.getElementById('clear-search');
const typeFilterSelect = document.getElementById('type-filter');
const sortOrderSelect = document.getElementById('sort-order');
const resetFiltersBtn = document.getElementById('reset-filters-btn');

// Stats Elements
const statTotal = document.getElementById('stat-total');
const statFeatures = document.getElementById('stat-features');
const statFixes = document.getElementById('stat-fixes');
const statDeprecations = document.getElementById('stat-deprecations');
const statCards = document.querySelectorAll('.stat-card');

// Modal Elements
const tweetModal = document.getElementById('tweet-modal');
const tweetTextarea = document.getElementById('tweet-textarea');
const charCounter = document.getElementById('char-counter');
const progressBarFill = document.getElementById('progress-bar-fill');
const submitTweetBtn = document.getElementById('submit-tweet-btn');
const cancelTweetBtn = document.getElementById('cancel-tweet-btn');
const closeModalBtn = document.getElementById('close-modal-btn');

// App Initialization
document.addEventListener('DOMContentLoaded', () => {
    initTheme();
    fetchReleaseNotes();
    setupEventListeners();
});

// Theme Management
function initTheme() {
    const savedTheme = localStorage.getItem('theme') || 'dark';
    document.body.className = `${savedTheme}-theme`;
    updateThemeIcon(savedTheme);
}

function toggleTheme() {
    const isDark = document.body.classList.contains('dark-theme');
    const newTheme = isDark ? 'light' : 'dark';
    document.body.className = `${newTheme}-theme`;
    localStorage.setItem('theme', newTheme);
    updateThemeIcon(newTheme);
}

function updateThemeIcon(theme) {
    const icon = themeToggle.querySelector('i');
    if (theme === 'dark') {
        icon.className = 'fa-solid fa-sun';
    } else {
        icon.className = 'fa-solid fa-moon';
    }
}

// Fetch Release Notes
async function fetchReleaseNotes(forceRefresh = false) {
    showLoading();
    
    // Animate spinner
    const spinner = refreshBtn.querySelector('.spinner-icon');
    spinner.classList.add('spinning');
    refreshBtn.disabled = true;

    try {
        const url = forceRefresh ? '/api/release-notes?refresh=true' : '/api/release-notes';
        const response = await fetch(url);
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        const result = await response.json();
        
        if (result.status === 'success' || result.status === 'partial_success') {
            releaseNotes = result.notes;
            updateStats();
            applyFilters();
        } else {
            throw new Error(result.message || 'Unknown error occurred');
        }
    } catch (error) {
        console.error('Error fetching release notes:', error);
        showError(error.message);
    } finally {
        spinner.classList.remove('spinning');
        refreshBtn.disabled = false;
    }
}

// Stats Calculation
function updateStats() {
    const total = releaseNotes.length;
    const features = releaseNotes.filter(n => n.type === 'Feature').length;
    const fixes = releaseNotes.filter(n => n.type === 'Fix').length;
    const deprecations = releaseNotes.filter(n => n.type === 'Deprecation').length;

    statTotal.textContent = total;
    statFeatures.textContent = features;
    statFixes.textContent = fixes;
    statDeprecations.textContent = deprecations;
}

// Filtering and Sorting
function applyFilters() {
    const searchVal = searchInput.value.toLowerCase().trim();
    
    // Filter by type and search keyword
    filteredNotes = releaseNotes.filter(note => {
        const matchesType = activeTypeFilter === 'All' || note.type === activeTypeFilter;
        const matchesSearch = !searchVal || 
            note.title.toLowerCase().includes(searchVal) || 
            note.content_text.toLowerCase().includes(searchVal);
        return matchesType && matchesSearch;
    });

    // Apply Sorting
    filteredNotes.sort((a, b) => {
        const dateA = new Date(a.date);
        const dateB = new Date(b.date);
        return currentSortOrder === 'newest' ? dateB - dateA : dateA - dateB;
    });

    renderNotes();
}

// Render Release Notes Grid
function renderNotes() {
    notesContainer.innerHTML = '';
    
    if (filteredNotes.length === 0) {
        showEmpty();
        return;
    }

    hideStates();

    filteredNotes.forEach(note => {
        const card = document.createElement('article');
        card.className = `note-card type-${note.type.toLowerCase()}`;
        card.setAttribute('data-id', note.id);
        
        // Match tag badge class
        const badgeClass = `badge-${note.type.toLowerCase()}`;
        
        card.innerHTML = `
            <div class="card-header">
                <div class="card-meta">
                    <span class="type-badge ${badgeClass}">${note.type}</span>
                    <span class="card-date"><i class="fa-regular fa-calendar-days"></i> ${formatDate(note.date)}</span>
                </div>
                <label class="card-selector" title="Select update for tweeting">
                    <input type="checkbox" class="note-select-checkbox">
                    <span class="custom-checkbox"></span>
                </label>
            </div>
            <h2 class="card-title">${escapeHtml(note.title)}</h2>
            <div class="card-body">
                ${note.content_html}
            </div>
            <div class="card-actions">
                <button class="read-more-btn" style="display: none;">
                    <span>Read More</span> <i class="fa-solid fa-chevron-down"></i>
                </button>
                <button class="card-tweet-btn primary-btn tweet-action-btn">
                    <i class="fa-brands fa-x-twitter"></i> Tweet
                </button>
            </div>
        `;

        // Add event listeners for this card
        const checkbox = card.querySelector('.note-select-checkbox');
        const titleEl = card.querySelector('.card-title');
        
        // Selecting cards
        checkbox.addEventListener('change', (e) => {
            if (e.target.checked) {
                // Uncheck others if we only support tweeting single selection
                document.querySelectorAll('.note-select-checkbox').forEach(cb => {
                    if (cb !== checkbox) {
                        cb.checked = false;
                        cb.closest('.note-card').classList.remove('selected-card');
                    }
                });
                card.classList.add('selected-card');
                selectedNoteId = note.id;
            } else {
                card.classList.remove('selected-card');
                if (selectedNoteId === note.id) {
                    selectedNoteId = null;
                }
            }
        });

        // Clicking card title can also select/toggle
        titleEl.addEventListener('click', () => {
            checkbox.click();
        });

        // Tweet button listener
        card.querySelector('.tweet-action-btn').addEventListener('click', (e) => {
            e.stopPropagation();
            openTweetComposer(note);
        });

        notesContainer.appendChild(card);
    });
}

// Tweet Composer Modal Logic
function openTweetComposer(note) {
    selectedNoteId = note.id;
    
    // Generate default tweet text
    const defaultText = makeDefaultTweet(note);
    tweetTextarea.value = defaultText;
    
    // Open Modal
    tweetModal.classList.add('active');
    updateCharCounter();
    
    // Focus textarea
    setTimeout(() => tweetTextarea.focus(), 100);
}

function makeDefaultTweet(note) {
    const handle = "📢 BQ Release:";
    const title = note.title.length > 80 ? note.title.substring(0, 77) + "..." : note.title;
    const link = note.link;
    const tags = "#BigQuery #GoogleCloud";
    
    // Core text parts
    const textStart = `${handle} ${title}\n\n`;
    const textEnd = `\n\nDetails: ${link} ${tags}`;
    
    // Available remaining characters for the description excerpt
    const maxExcerptLen = 280 - textStart.length - textEnd.length;
    
    let excerpt = note.content_text.replace(/\s+/g, ' ');
    if (excerpt.length > maxExcerptLen) {
        excerpt = excerpt.substring(0, maxExcerptLen - 3) + "...";
    }
    
    if (maxExcerptLen > 20) {
        return `${textStart}"${excerpt}"${textEnd}`;
    } else {
        return `${textStart}${textEnd}`;
    }
}

function updateCharCounter() {
    const len = tweetTextarea.value.length;
    charCounter.textContent = `${len} / 280`;
    
    // Update progress bar
    const percentage = Math.min((len / 280) * 100, 100);
    progressBarFill.style.width = `${percentage}%`;
    
    if (len > 280) {
        progressBarFill.classList.add('warning');
        submitTweetBtn.disabled = true;
        charCounter.style.color = 'var(--color-deprecation)';
    } else {
        progressBarFill.classList.remove('warning');
        submitTweetBtn.disabled = len === 0;
        charCounter.style.color = 'var(--text-secondary)';
    }
}

function closeTweetComposer() {
    tweetModal.classList.remove('active');
}

function publishTweet() {
    const text = tweetTextarea.value;
    if (text.length > 280 || text.length === 0) return;
    
    const tweetUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
    window.open(tweetUrl, '_blank', 'noopener,noreferrer');
    closeTweetComposer();
}

// Event Listeners Setup
function setupEventListeners() {
    // Refresh & Retry
    refreshBtn.addEventListener('click', () => fetchReleaseNotes(true));
    retryBtn.addEventListener('click', () => fetchReleaseNotes(true));
    
    // Theme Toggle
    themeToggle.addEventListener('click', toggleTheme);

    // Search Box Inputs
    searchInput.addEventListener('input', () => {
        if (searchInput.value.length > 0) {
            clearSearchBtn.style.display = 'block';
        } else {
            clearSearchBtn.style.display = 'none';
        }
        applyFilters();
    });

    clearSearchBtn.addEventListener('click', () => {
        searchInput.value = '';
        clearSearchBtn.style.display = 'none';
        applyFilters();
        searchInput.focus();
    });

    // Filtering select controls
    typeFilterSelect.addEventListener('change', (e) => {
        activeTypeFilter = e.target.value;
        updateActiveStatHighlight();
        applyFilters();
    });

    sortOrderSelect.addEventListener('change', (e) => {
        currentSortOrder = e.target.value;
        applyFilters();
    });

    resetFiltersBtn.addEventListener('click', resetFilters);

    // Click stats to filter
    statCards.forEach(card => {
        card.addEventListener('click', () => {
            const filterValue = card.getAttribute('data-filter');
            activeTypeFilter = filterValue;
            typeFilterSelect.value = filterValue;
            updateActiveStatHighlight();
            applyFilters();
        });
    });

    // Modal Events
    closeModalBtn.addEventListener('click', closeTweetComposer);
    cancelTweetBtn.addEventListener('click', closeTweetComposer);
    submitTweetBtn.addEventListener('click', publishTweet);
    tweetTextarea.addEventListener('input', updateCharCounter);

    // Close modal on click outside container
    tweetModal.addEventListener('click', (e) => {
        if (e.target === tweetModal) {
            closeTweetComposer();
        }
    });

    // ESC key close modal
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && tweetModal.classList.contains('active')) {
            closeTweetComposer();
        }
    });
}

function resetFilters() {
    searchInput.value = '';
    clearSearchBtn.style.display = 'none';
    activeTypeFilter = 'All';
    typeFilterSelect.value = 'All';
    currentSortOrder = 'newest';
    sortOrderSelect.value = 'newest';
    updateActiveStatHighlight();
    applyFilters();
}

function updateActiveStatHighlight() {
    statCards.forEach(card => {
        if (card.getAttribute('data-filter') === activeTypeFilter) {
            card.classList.add('active-filter');
        } else {
            card.classList.remove('active-filter');
        }
    });
}

// Helpers
function showLoading() {
    loadingSkeleton.style.display = 'block';
    notesContainer.style.display = 'none';
    errorState.style.display = 'none';
    emptyState.style.display = 'none';
}

function hideStates() {
    loadingSkeleton.style.display = 'none';
    notesContainer.style.display = 'flex';
    errorState.style.display = 'none';
    emptyState.style.display = 'none';
}

function showError(message) {
    loadingSkeleton.style.display = 'none';
    notesContainer.style.display = 'none';
    errorState.style.display = 'flex';
    emptyState.style.display = 'none';
    errorMessage.textContent = message || 'Unable to load BigQuery Release notes.';
}

function showEmpty() {
    loadingSkeleton.style.display = 'none';
    notesContainer.style.display = 'none';
    errorState.style.display = 'none';
    emptyState.style.display = 'flex';
}

function formatDate(dateStr) {
    if (!dateStr) return 'Recent';
    try {
        const options = { year: 'numeric', month: 'short', day: 'numeric' };
        const date = new Date(dateStr);
        if (isNaN(date)) return dateStr;
        return date.toLocaleDateString('en-US', options);
    } catch {
        return dateStr;
    }
}

function escapeHtml(unsafe) {
    if (!unsafe) return '';
    return unsafe
         .replace(/&/g, "&amp;")
         .replace(/</g, "&lt;")
         .replace(/>/g, "&gt;")
         .replace(/"/g, "&quot;")
         .replace(/'/g, "&#039;");
}
