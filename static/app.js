/**
 * BigQuery Release Notes Hub - Client Application
 */

document.addEventListener('DOMContentLoaded', () => {
    // Application State
    const state = {
        allReleases: [],
        filteredReleases: [],
        filters: {
            category: 'all',
            search: ''
        },
        sortBy: 'desc' // 'desc' for newest first, 'asc' for oldest first
    };

    // DOM Elements
    const elements = {
        themeToggle: document.getElementById('theme-toggle'),
        searchInput: document.getElementById('search-input'),
        clearSearchBtn: document.getElementById('clear-search-btn'),
        categoryFilters: document.getElementById('category-filters'),
        sortOrderBtn: document.getElementById('sort-order-btn'),
        releasesTimeline: document.getElementById('releases-timeline'),
        releasesList: document.getElementById('releases-list'),
        loadingSpinner: document.getElementById('loading-spinner'),
        errorMessage: document.getElementById('error-message'),
        errorText: document.getElementById('error-text'),
        emptyState: document.getElementById('empty-state'),
        retryBtn: document.getElementById('retry-btn'),
        clearFiltersBtn: document.getElementById('clear-filters-btn'),
        activeFiltersSummary: document.getElementById('active-filters-summary'),
        filterChips: document.getElementById('filter-chips'),
        resetAllFilters: document.getElementById('reset-all-filters'),
        cacheInfo: document.getElementById('cache-info'),
        stats: {
            total: document.querySelector('#stat-total .stat-value'),
            features: document.querySelector('#stat-features .stat-value'),
            changes: document.querySelector('#stat-changes .stat-value'),
            fixes: document.querySelector('#stat-fixes .stat-value')
        }
    };

    // ==========================================================================
    // THEME HANDLING
    // ==========================================================================
    function initTheme() {
        const savedTheme = localStorage.getItem('theme') || 'dark';
        document.documentElement.setAttribute('data-theme', savedTheme);
        updateThemeIcon(savedTheme);
    }

    function toggleTheme() {
        const currentTheme = document.documentElement.getAttribute('data-theme');
        const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
        document.documentElement.setAttribute('data-theme', newTheme);
        localStorage.setItem('theme', newTheme);
        updateThemeIcon(newTheme);
    }

    function updateThemeIcon(theme) {
        const icon = elements.themeToggle.querySelector('i');
        if (theme === 'dark') {
            icon.className = 'fa-solid fa-sun';
        } else {
            icon.className = 'fa-solid fa-moon';
        }
    }

    // ==========================================================================
    // DATA FETCHING & PARSING
    // ==========================================================================
    async function fetchReleases() {
        showState('loading');
        try {
            const response = await fetch('/api/releases');
            if (!response.ok) {
                throw new Error(`Server returned status: ${response.status}`);
            }
            const data = await response.json();
            if (!data.success) {
                throw new Error(data.error || 'Failed to fetch release notes.');
            }
            
            // Process and enrich data
            state.allReleases = data.releases.map(release => {
                const category = classifyRelease(release);
                return {
                    ...release,
                    category,
                    formattedDate: formatDate(release.updated),
                    dateMs: new Date(release.updated).getTime()
                };
            });
            
            // Update cache info
            if (data.cached_at) {
                elements.cacheInfo.innerHTML = `<i class="fa-solid fa-clock-rotate-left"></i> Cached: ${data.cached_at}`;
            } else {
                elements.cacheInfo.innerHTML = `<i class="fa-solid fa-circle-check"></i> Live Data`;
            }

            // Init dashboard and render
            updateDashboardStats();
            applyFiltersAndRender();
            
            // Check for direct deep-link in URL hash
            setTimeout(handleHashLink, 500);

        } catch (error) {
            console.error('Error loading release notes:', error);
            elements.errorText.textContent = error.message || 'Could not fetch data from BigQuery RSS feed. Make sure the Flask server is running and connected to the internet.';
            showState('error');
        }
    }

    // Heuristic Classification of Releases
    function classifyRelease(release) {
        const title = release.title.toLowerCase();
        const content = release.content.toLowerCase();
        const fullText = `${title} ${content}`;

        if (fullText.includes('deprecat') || fullText.includes('no longer support') || fullText.includes('discontinued') || fullText.includes('sunset')) {
            return 'deprecated';
        }
        if (fullText.includes('resolved') || fullText.includes('fixed a bug') || fullText.includes('bug fix') || fullText.includes('regression') || fullText.includes('issue with')) {
            return 'fixed';
        }
        if (fullText.includes('feature') || fullText.includes('generally available') || fullText.includes('introduce') || fullText.includes('now support') || fullText.includes('preview') || fullText.includes('allows you to') || fullText.includes('ga release')) {
            return 'new';
        }
        if (fullText.includes('change') || fullText.includes('update') || fullText.includes('modified') || fullText.includes('behavior')) {
            return 'changed';
        }
        
        // Fallback heuristics
        return 'new'; 
    }

    function formatDate(dateString) {
        if (!dateString) return 'Unknown Date';
        try {
            const date = new Date(dateString);
            return date.toLocaleDateString('en-US', {
                year: 'numeric',
                month: 'long',
                day: 'numeric'
            });
        } catch (e) {
            return dateString;
        }
    }

    // ==========================================================================
    // FILTERING, SORTING, & SEARCH
    // ==========================================================================
    function applyFiltersAndRender() {
        const { category, search } = state.filters;
        
        state.filteredReleases = state.allReleases.filter(release => {
            // Category Filter
            if (category !== 'all' && release.category !== category) {
                return false;
            }
            
            // Text Search Filter
            if (search.trim() !== '') {
                const searchLower = search.toLowerCase();
                const matchesTitle = release.title.toLowerCase().includes(searchLower);
                const matchesContent = release.content.toLowerCase().includes(searchLower);
                if (!matchesTitle && !matchesContent) {
                    return false;
                }
            }
            
            return true;
        });

        // Apply Sort
        sortReleases();

        // Render List
        renderReleases();
        
        // Update active filter chip indicator
        renderFilterChips();
    }

    function sortReleases() {
        state.filteredReleases.sort((a, b) => {
            if (state.sortBy === 'desc') {
                return b.dateMs - a.dateMs;
            } else {
                return a.dateMs - b.dateMs;
            }
        });
    }

    function renderFilterChips() {
        const { category, search } = state.filters;
        elements.filterChips.innerHTML = '';
        
        const hasFilters = category !== 'all' || search.trim() !== '';
        
        if (!hasFilters) {
            elements.activeFiltersSummary.style.display = 'none';
            return;
        }

        elements.activeFiltersSummary.style.display = 'flex';

        if (category !== 'all') {
            const categoryLabels = {
                new: 'Features',
                changed: 'Changes',
                deprecated: 'Deprecations',
                fixed: 'Fixes'
            };
            const chip = createChip(`Category: ${categoryLabels[category]}`, () => {
                state.filters.category = 'all';
                // Update active tab styling
                document.querySelectorAll('.filter-tab').forEach(tab => {
                    tab.classList.toggle('active', tab.dataset.category === 'all');
                });
                applyFiltersAndRender();
            });
            elements.filterChips.appendChild(chip);
        }

        if (search.trim() !== '') {
            const chip = createChip(`Search: "${search}"`, () => {
                state.filters.search = '';
                elements.searchInput.value = '';
                elements.clearSearchBtn.style.display = 'none';
                applyFiltersAndRender();
            });
            elements.filterChips.appendChild(chip);
        }
    }

    function createChip(text, onRemove) {
        const chipEl = document.createElement('div');
        chipEl.className = 'chip';
        chipEl.innerHTML = `
            <span>${escapeHTML(text)}</span>
            <button aria-label="Remove filter"><i class="fa-solid fa-xmark"></i></button>
        `;
        chipEl.querySelector('button').addEventListener('click', onRemove);
        return chipEl;
    }

    // ==========================================================================
    // UI RENDERING & COMPONENT GENERATION
    // ==========================================================================
    function renderReleases() {
        elements.releasesList.innerHTML = '';
        
        if (state.filteredReleases.length === 0) {
            showState('empty');
            return;
        }

        showState('timeline');
        
        state.filteredReleases.forEach(release => {
            const releaseCard = createReleaseCard(release);
            elements.releasesList.appendChild(releaseCard);
        });
    }

    function createReleaseCard(release) {
        const itemEl = document.createElement('div');
        itemEl.className = 'release-item';
        // Unique ID slug for URL hashing
        const slug = getReleaseSlug(release);
        itemEl.id = slug;

        const categoryData = {
            new: { label: 'Feature', class: 'badge-feat', icon: 'fa-wand-magic-sparkles' },
            changed: { label: 'Change', class: 'badge-change', icon: 'fa-sliders' },
            deprecated: { label: 'Deprecation', class: 'badge-dep', icon: 'fa-triangle-exclamation' },
            fixed: { label: 'Fix', class: 'badge-fix', icon: 'fa-bug-slash' }
        };

        const cat = categoryData[release.category] || categoryData.new;

        itemEl.innerHTML = `
            <div class="timeline-node"></div>
            <article class="release-card">
                <header class="card-header">
                    <div class="card-title-area">
                        <h2 class="card-title">${escapeHTML(release.title)}</h2>
                        <div class="card-meta">
                            <span class="badge ${cat.class}">
                                <i class="fa-solid ${cat.icon}"></i>&nbsp;&nbsp;${cat.label}
                            </span>
                            <span class="release-date">
                                <i class="fa-regular fa-calendar-days"></i> ${release.formattedDate}
                            </span>
                        </div>
                    </div>
                    <div class="card-actions">
                        <button class="card-btn copy-link-btn" title="Copy direct link to this release">
                            <i class="fa-solid fa-link"></i>
                        </button>
                        <button class="card-btn share-btn" title="Share release">
                            <i class="fa-solid fa-share-nodes"></i>
                        </button>
                    </div>
                </header>
                <div class="card-body">
                    ${release.content}
                </div>
                <div class="card-expand-indicator">
                    <span>Show Details</span>
                    <i class="fa-solid fa-chevron-down"></i>
                </div>
            </article>
        `;

        // Card expand interaction
        const card = itemEl.querySelector('.release-card');
        card.addEventListener('click', (e) => {
            // Ignore click if user clicked a button or copy link
            if (e.target.closest('.card-btn') || e.target.closest('a')) {
                return;
            }
            
            toggleExpand(itemEl);
        });

        // Copy direct link listener
        const copyBtn = itemEl.querySelector('.copy-link-btn');
        copyBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            copyLinkToClipboard(slug, copyBtn);
        });

        // Share button listener
        const shareBtn = itemEl.querySelector('.share-btn');
        shareBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            shareRelease(release, slug, shareBtn);
        });

        return itemEl;
    }

    function toggleExpand(itemEl) {
        const isExpanded = itemEl.classList.toggle('expanded');
        const indicatorText = itemEl.querySelector('.card-expand-indicator span');
        indicatorText.textContent = isExpanded ? 'Hide Details' : 'Show Details';
    }

    function getReleaseSlug(release) {
        // Feed entry ID is usually a full URI, extract the last path element
        if (release.id) {
            const parts = release.id.split('/');
            const lastPart = parts[parts.length - 1];
            if (lastPart) return `note-${lastPart.replace(/[^a-zA-Z0-9-]/g, '')}`;
        }
        // Fallback to title based hash
        return `note-${release.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').substring(0, 30)}`;
    }

    function handleHashLink() {
        const hash = window.location.hash;
        if (hash) {
            const targetEl = document.querySelector(hash);
            if (targetEl) {
                // Expand the target card
                targetEl.classList.add('expanded');
                const indicatorText = targetEl.querySelector('.card-expand-indicator span');
                if (indicatorText) indicatorText.textContent = 'Hide Details';

                // Scroll to target element smoothly
                targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
                
                // Highlight card with dynamic glow border
                const card = targetEl.querySelector('.release-card');
                card.style.borderColor = 'var(--accent-magenta)';
                setTimeout(() => {
                    card.style.borderColor = '';
                }, 3000);
            }
        }
    }

    function copyLinkToClipboard(slug, button) {
        const url = `${window.location.origin}${window.location.pathname}#${slug}`;
        
        navigator.clipboard.writeText(url).then(() => {
            // Visual feedback
            const icon = button.querySelector('i');
            icon.className = 'fa-solid fa-check';
            button.style.borderColor = 'var(--accent-green)';
            button.style.color = 'var(--accent-green)';
            
            setTimeout(() => {
                icon.className = 'fa-solid fa-link';
                button.style.borderColor = '';
                button.style.color = '';
            }, 2000);
        }).catch(err => {
            console.error('Could not copy link: ', err);
        });
    }

    function shareRelease(release, slug, button) {
        const shareUrl = `${window.location.origin}${window.location.pathname}#${slug}`;
        const shareData = {
            title: `BigQuery Update: ${release.title}`,
            text: `Check out this Google BigQuery release note from ${release.formattedDate}`,
            url: shareUrl
        };

        if (navigator.share) {
            navigator.share(shareData)
                .catch((error) => console.log('Error sharing', error));
        } else {
            // Fallback: Copy link
            copyLinkToClipboard(slug, button);
        }
    }

    // ==========================================================================
    // STATS & DASHBOARD UPDATE
    // ==========================================================================
    function updateDashboardStats() {
        const counts = {
            total: state.allReleases.length,
            features: 0,
            changes: 0,
            fixes: 0
        };

        state.allReleases.forEach(release => {
            if (release.category === 'new') counts.features++;
            else if (release.category === 'changed') counts.changes++;
            else if (release.category === 'fixed' || release.category === 'deprecated') counts.fixes++; 
        });

        // Add animated count up
        animateCount(elements.stats.total, counts.total);
        animateCount(elements.stats.features, counts.features);
        animateCount(elements.stats.changes, counts.changes);
        animateCount(elements.stats.fixes, counts.fixes);
    }

    function animateCount(element, target) {
        let current = 0;
        const duration = 1000; // 1s animation
        const steps = 30;
        const stepTime = duration / steps;
        const increment = Math.ceil(target / steps);
        
        const timer = setInterval(() => {
            current += increment;
            if (current >= target) {
                element.textContent = target;
                clearInterval(timer);
            } else {
                element.textContent = current;
            }
        }, stepTime);
    }

    // ==========================================================================
    // EVENT LISTENERS & INTERACTION HANDLERS
    // ==========================================================================
    
    // Theme Toggle
    elements.themeToggle.addEventListener('click', toggleTheme);

    // Search input
    elements.searchInput.addEventListener('input', (e) => {
        const val = e.target.value;
        state.filters.search = val;
        
        // Show/hide clear button
        elements.clearSearchBtn.style.display = val.length > 0 ? 'block' : 'none';
        
        applyFiltersAndRender();
    });

    // Clear search button
    elements.clearSearchBtn.addEventListener('click', () => {
        elements.searchInput.value = '';
        state.filters.search = '';
        elements.clearSearchBtn.style.display = 'none';
        applyFiltersAndRender();
    });

    // Category Tabs
    elements.categoryFilters.addEventListener('click', (e) => {
        const tab = e.target.closest('.filter-tab');
        if (!tab) return;
        
        // Update active class
        document.querySelectorAll('.filter-tab').forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        
        state.filters.category = tab.dataset.category;
        applyFiltersAndRender();
    });

    // Sort order button
    elements.sortOrderBtn.addEventListener('click', () => {
        const newOrder = state.sortBy === 'desc' ? 'asc' : 'desc';
        state.sortBy = newOrder;
        
        // Update UI button
        const label = elements.sortOrderBtn.querySelector('span');
        const icon = elements.sortOrderBtn.querySelector('i');
        
        if (newOrder === 'desc') {
            label.textContent = 'Newest First';
            icon.className = 'fa-solid fa-arrow-down-short-wide';
        } else {
            label.textContent = 'Oldest First';
            icon.className = 'fa-solid fa-arrow-up-wide-short';
        }
        
        applyFiltersAndRender();
    });

    // Retry and Clear Filter buttons
    elements.retryBtn.addEventListener('click', fetchReleases);
    
    elements.clearFiltersBtn.addEventListener('click', resetFilters);
    elements.resetAllFilters.addEventListener('click', resetFilters);

    function resetFilters() {
        state.filters.category = 'all';
        state.filters.search = '';
        elements.searchInput.value = '';
        elements.clearSearchBtn.style.display = 'none';
        
        document.querySelectorAll('.filter-tab').forEach(tab => {
            tab.classList.toggle('active', tab.dataset.category === 'all');
        });
        
        applyFiltersAndRender();
    }

    // ==========================================================================
    // UTILITY METHODS
    // ==========================================================================
    function showState(view) {
        // Hide all states
        elements.loadingSpinner.style.display = 'none';
        elements.errorMessage.style.display = 'none';
        elements.emptyState.style.display = 'none';
        elements.releasesTimeline.style.display = 'none';

        // Show matching view
        if (view === 'loading') elements.loadingSpinner.style.display = 'flex';
        else if (view === 'error') elements.errorMessage.style.display = 'block';
        else if (view === 'empty') elements.emptyState.style.display = 'block';
        else if (view === 'timeline') elements.releasesTimeline.style.display = 'block';
    }

    function escapeHTML(str) {
        return str.replace(/[&<>'"]/g, 
            tag => ({
                '&': '&amp;',
                '<': '&lt;',
                '>': '&gt;',
                "'": '&#39;',
                '"': '&quot;'
            }[tag] || tag)
        );
    }

    // Initialize Page
    initTheme();
    fetchReleases();
});
