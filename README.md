# BigQuery Release Notes Hub 🚀

A modern, highly-aesthetic web dashboard for tracking, searching, and filtering Google Cloud BigQuery release notes. Built using a lightweight Python Flask backend and a modern vanilla HTML, CSS, and JS frontend.

## 🎨 Key Features

- **Dashboard Statistics Bar**: Live, animated counters showing total updates, new features, behavioral changes, and bug fixes.
- **Timeline Visualization**: Clean, interactive timeline layout with smooth fade-in animations.
- **Intelligent Categorization**: Automatic classification of releases into *Features*, *Changes*, *Deprecations*, and *Fixes* using smart text heuristics.
- **Robust Searching & Filtering**: Search text immediately with custom tags, categories, and toggles for sorting direction (newest vs. oldest).
- **Persistent Light/Dark Mode**: A beautiful, premium dark mode (default) with a fluid toggle to light mode, saved directly in browser local storage.
- **Deep Linking & Sharing**: Easily copy a direct link to a specific release note. Visiting the link automatically scrolls to and expands that specific update.
- **Server-Side Caching**: Automatically caches the BigQuery feed for 30 minutes to reduce page load time and avoid rate-limiting or heavy bandwidth use from Google's XML feed.

## 📁 Project Structure

- `app.py`: Flask backend, handles feed fetching, 30-minute caching, and XML parsing.
- `templates/index.html`: Client dashboard markup shell.
- `static/style.css`: Responsive grid styling, glassmorphism UI, timeline animations, and syntax highlighting styles.
- `static/app.js`: Interactive logic, classification engine, theme management, search, and deep-link scroll handling.
- `requirements.txt`: Package dependencies (`Flask` and `requests`).

## 🛠️ How to Run

1. **Activate the Virtual Environment**:
   - On Windows (PowerShell):
     ```powershell
     .\venv\Scripts\Activate.ps1
     ```
   - On Linux/macOS:
     ```bash
     source venv/bin/activate
     ```

2. **Install Dependencies** (if not already installed):
   - Already bundled in standard setup:
     ```bash
     pip install -r requirements.txt
     ```

3. **Start the Application**:
   - Run the Flask server:
     ```bash
     python app.py
     ```

4. **Access in the Browser**:
   - Open your browser and navigate to [http://localhost:5000](http://localhost:5000).
