import os
import xml.etree.ElementTree as ET
import time
from flask import Flask, jsonify, render_template
import requests

app = Flask(__name__)

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"
CACHE_FILE = "feed_cache.xml"
CACHE_DURATION = 1800  # Cache for 30 minutes

def get_feed_data():
    """Fetches the XML feed from Google or returns cached data if fresh."""
    now = time.time()
    
    # Check if cache exists and is fresh
    if os.path.exists(CACHE_FILE):
        mtime = os.path.getmtime(CACHE_FILE)
        if now - mtime < CACHE_DURATION:
            try:
                with open(CACHE_FILE, "rb") as f:
                    return f.read()
            except Exception as e:
                app.logger.error(f"Error reading cache: {e}")

    # Fetch new data
    try:
        response = requests.get(FEED_URL, timeout=15)
        response.raise_for_status()
        data = response.content
        
        # Save to cache
        try:
            with open(CACHE_FILE, "wb") as f:
                f.write(data)
        except Exception as e:
            app.logger.error(f"Error writing cache: {e}")
            
        return data
    except Exception as e:
        app.logger.error(f"Error fetching feed: {e}")
        # If fetch fails, fallback to cache if available even if stale
        if os.path.exists(CACHE_FILE):
            try:
                with open(CACHE_FILE, "rb") as f:
                    return f.read()
            except Exception as e_inner:
                app.logger.error(f"Error reading cache during fallback: {e_inner}")
        
        raise e

def parse_release_notes(xml_data):
    """Parses Atom XML feed and extracts structured release notes."""
    root = ET.fromstring(xml_data)
    
    # Atom namespace
    ns = {'atom': 'http://www.w3.org/2005/Atom'}
    
    releases = []
    
    for entry in root.findall('atom:entry', ns):
        # Extract title
        title_el = entry.find('atom:title', ns)
        title = title_el.text if title_el is not None else "Untitled Release"
        
        # Extract updated date
        updated_el = entry.find('atom:updated', ns)
        updated = updated_el.text if updated_el is not None else ""
        
        # Extract id
        id_el = entry.find('atom:id', ns)
        entry_id = id_el.text if id_el is not None else ""
        
        # Extract HTML content
        content_el = entry.find('atom:content', ns)
        content = content_el.text if content_el is not None else ""
        
        # Try to parse category/type from title or content to classify the notes
        # Google release notes often have prefixes or text in titles like "BigQuery:"
        clean_title = title.replace("BigQuery:", "").strip()
        
        releases.append({
            "id": entry_id,
            "title": clean_title,
            "raw_title": title,
            "updated": updated,
            "content": content
        })
        
    return releases

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/releases')
def api_releases():
    try:
        xml_data = get_feed_data()
        releases = parse_release_notes(xml_data)
        return jsonify({
            "success": True,
            "count": len(releases),
            "releases": releases,
            "cached_at": time.ctime(os.path.getmtime(CACHE_FILE)) if os.path.exists(CACHE_FILE) else None
        })
    except Exception as e:
        return jsonify({
            "success": False,
            "error": str(e)
        }), 500

if __name__ == '__main__':
    app.run(debug=True, host='0.0.0.0', port=5000)
