document.addEventListener('DOMContentLoaded', () => {
    // DOM Elements
    const refreshBtn = document.getElementById('refresh-btn');
    const spinner = document.getElementById('spinner');
    const notesContainer = document.getElementById('notes-container');
    const loadingState = document.getElementById('loading-state');
    const errorState = document.getElementById('error-state');
    const errorMessage = document.getElementById('error-message');
    const retryBtn = document.getElementById('retry-btn');
    const updateCountBadge = document.getElementById('update-count');
    const statusText = document.getElementById('status-text');
    const statusIndicator = document.querySelector('.status-indicator');

    // Modal Elements
    const tweetModal = document.getElementById('tweet-overlay') || document.getElementById('tweet-modal');
    const closeModalBtn = document.getElementById('close-modal-btn');
    const cancelTweetBtn = document.getElementById('cancel-tweet-btn');
    const submitTweetBtn = document.getElementById('submit-tweet-btn');
    const tweetTextarea = document.getElementById('tweet-textarea');
    const charCounter = document.getElementById('char-counter');
    const modalNoteTitle = document.getElementById('modal-note-title');
    const modalNoteDate = document.getElementById('modal-note-date');

    // State Variables
    let currentReleases = [];
    let selectedRelease = null;
    const TWITTER_CHAR_LIMIT = 280;
    const TWITTER_LINK_LENGTH = 23; // Twitter counts any URL as 23 characters

    // Init
    fetchReleases();

    // Event Listeners
    refreshBtn.addEventListener('click', fetchReleases);
    retryBtn.addEventListener('click', fetchReleases);
    
    // Modal Close Listeners
    closeModalBtn.addEventListener('click', hideTweetModal);
    cancelTweetBtn.addEventListener('click', hideTweetModal);
    tweetModal.addEventListener('click', (e) => {
        if (e.target === tweetModal) hideTweetModal();
    });

    // Real-time character count checking
    tweetTextarea.addEventListener('input', updateCharCounter);

    // Send tweet listener
    submitTweetBtn.addEventListener('click', sendTweet);

    /**
     * Fetches release notes from the server API
     */
    async function fetchReleases() {
        setLoading(true);
        updateStatus('syncing', 'Syncing...');
        
        try {
            const response = await fetch('/api/releases');
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            const data = await response.json();
            
            if (data.status === 'success') {
                currentReleases = data.releases;
                renderReleases(currentReleases);
                updateStatus('online', 'Connected');
            } else {
                throw new Error(data.message || 'Unknown error occurred');
            }
        } catch (error) {
            console.error('Error fetching release notes:', error);
            showError(error.message);
            updateStatus('offline', 'Error Syncing');
        } finally {
            setLoading(false);
        }
    }

    /**
     * Sets UI loading state
     */
    function setLoading(isLoading) {
        if (isLoading) {
            loadingState.classList.remove('hidden');
            notesContainer.classList.add('hidden');
            errorState.classList.add('hidden');
            spinner.classList.add('spinning');
            refreshBtn.disabled = true;
        } else {
            loadingState.classList.add('hidden');
            spinner.classList.remove('spinning');
            refreshBtn.disabled = false;
        }
    }

    /**
     * Shows error state
     */
    function showError(message) {
        errorState.classList.remove('hidden');
        notesContainer.classList.add('hidden');
        errorMessage.textContent = message || 'An error occurred while fetching the updates. Please try again.';
    }

    /**
     * Updates the connection status indicator
     */
    function updateStatus(status, text) {
        statusIndicator.className = 'status-indicator';
        statusIndicator.classList.add(status);
        statusText.textContent = text;
    }

    /**
     * Renders release notes cards
     */
    function renderReleases(releases) {
        notesContainer.innerHTML = '';
        updateCountBadge.textContent = `${releases.length} updates`;

        if (releases.length === 0) {
            notesContainer.innerHTML = `
                <div class="empty-state">
                    <i class="fa-solid fa-folder-open error-icon" style="color: var(--text-muted)"></i>
                    <h3>No releases found</h3>
                    <p>No recent BigQuery release notes could be fetched.</p>
                </div>
            `;
            notesContainer.classList.remove('hidden');
            return;
        }

        releases.forEach((release, index) => {
            const formattedDate = formatDate(release.updated);
            const card = document.createElement('article');
            card.className = 'card glass-card release-card';
            card.innerHTML = `
                <div class="release-header">
                    <div class="release-title-area">
                        <h3 class="release-card-title">${escapeHTML(release.title)}</h3>
                        <span class="release-card-date"><i class="fa-regular fa-calendar"></i> ${formattedDate}</span>
                    </div>
                </div>
                <div class="release-body">
                    ${release.content}
                </div>
                <div class="release-actions">
                    <button class="btn btn-twitter tweet-card-btn" data-index="${index}">
                        <i class="fa-brands fa-x-twitter"></i> Share Update
                    </button>
                </div>
            `;
            notesContainer.appendChild(card);
        });

        // Add event listeners to the new tweet buttons
        const tweetButtons = notesContainer.querySelectorAll('.tweet-card-btn');
        tweetButtons.forEach(button => {
            button.addEventListener('click', (e) => {
                const index = e.currentTarget.getAttribute('data-index');
                openTweetComposer(releases[index]);
            });
        });

        notesContainer.classList.remove('hidden');
    }

    /**
     * Formats ISO date string to a human-readable format
     */
    function formatDate(dateString) {
        if (!dateString) return 'Recent Update';
        try {
            const date = new Date(dateString);
            if (isNaN(date.getTime())) return dateString;
            return date.toLocaleDateString('en-US', {
                year: 'numeric',
                month: 'long',
                day: 'numeric'
            });
        } catch (e) {
            return dateString;
        }
    }

    /**
     * Escape HTML helper
     */
    function escapeHTML(str) {
        return str
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }

    /**
     * Strips HTML tags and collapses whitespace
     */
    function stripHtml(html) {
        const tempDiv = document.createElement("div");
        tempDiv.innerHTML = html;
        
        // Add spaces after block level tags so text doesn't collapse together
        const blockElements = tempDiv.querySelectorAll('p, li, h1, h2, h3, h4, h5, h6, br, div, tr');
        blockElements.forEach(el => {
            el.after(' ');
        });

        const text = tempDiv.textContent || tempDiv.innerText || "";
        return text.replace(/\s+/g, ' ').trim();
    }

    /**
     * Pre-populates the tweet draft and opens the composer modal
     */
    function openTweetComposer(release) {
        selectedRelease = release;
        
        // Setup titles
        modalNoteTitle.textContent = release.title;
        modalNoteDate.textContent = formatDate(release.updated);

        // Build default tweet draft
        const cleanContent = stripHtml(release.content);
        const link = release.link || 'https://cloud.google.com/bigquery/docs/release-notes';
        
        // Build base elements of our tweet
        const titlePart = `BigQuery Update (${formatDate(release.updated)}): `;
        const hashtags = `\n\n#BigQuery #GoogleCloud`;
        
        // Calculate length constraints for the customizable content
        // Note: Twitter shortens all URLs to 23 characters
        const urlPlaceholder = ' '.repeat(TWITTER_LINK_LENGTH); 
        const staticText = `${titlePart}${hashtags} ${urlPlaceholder}`;
        const staticLength = staticText.length;
        const availableSpace = TWITTER_CHAR_LIMIT - staticLength;

        // Truncate the main content if it exceeds the available space
        let snippet = cleanContent;
        if (snippet.length > availableSpace) {
            snippet = snippet.substring(0, availableSpace - 3) + '...';
        }

        // Combine for composer
        const draftTweet = `${titlePart}${snippet}${hashtags} ${link}`;
        
        tweetTextarea.value = draftTweet;
        updateCharCounter();
        
        // Display modal
        tweetModal.classList.remove('hidden');
        tweetTextarea.focus();
    }

    /**
     * Closes the composer modal
     */
    function hideTweetModal() {
        tweetModal.classList.add('hidden');
        selectedRelease = null;
    }

    /**
     * Updates character counter based on Twitter rules
     */
    function updateCharCounter() {
        const text = tweetTextarea.value;
        
        // Simple Twitter character count simulation:
        // Replace links with a 23-char placeholder for counting accuracy
        const urlRegex = /(https?:\/\/[^\s]+)/g;
        let countText = text;
        const matches = text.match(urlRegex);
        
        if (matches) {
            matches.forEach(match => {
                countText = countText.replace(match, ' '.repeat(TWITTER_LINK_LENGTH));
            });
        }
        
        const remaining = TWITTER_CHAR_LIMIT - countText.length;
        charCounter.textContent = remaining;
        
        if (remaining < 0) {
            charCounter.parentElement.classList.add('danger');
            submitTweetBtn.disabled = true;
        } else {
            charCounter.parentElement.classList.remove('danger');
            submitTweetBtn.disabled = false;
        }
    }

    /**
     * Submits the tweet text to Twitter's web intent endpoint
     */
    function sendTweet() {
        if (!tweetTextarea.value.trim()) return;
        
        const tweetText = tweetTextarea.value;
        const encodedText = encodeURIComponent(tweetText);
        const twitterUrl = `https://twitter.com/intent/tweet?text=${encodedText}`;
        
        window.open(twitterUrl, '_blank', 'noopener,noreferrer');
        hideTweetModal();
    }
});
