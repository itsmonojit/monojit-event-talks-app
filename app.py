import os
import requests
import feedparser
from flask import Flask, jsonify, render_template

app = Flask(__name__)

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/releases')
def get_releases():
    try:
        # Fetch the feed
        headers = {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
        }
        response = requests.get(FEED_URL, headers=headers, timeout=15)
        response.raise_for_status()
        
        # Parse the feed
        feed = feedparser.parse(response.content)
        
        releases = []
        for entry in feed.entries:
            # Extract content. Google Cloud feeds usually put HTML content in entry.content[0].value
            content = ""
            if 'content' in entry and len(entry.content) > 0:
                content = entry.content[0].value
            elif 'summary' in entry:
                content = entry.summary
            elif 'description' in entry:
                content = entry.description
                
            releases.append({
                'id': entry.get('id', ''),
                'title': entry.get('title', 'BigQuery Update'),
                'updated': entry.get('updated', ''),
                'link': entry.get('link', ''),
                'content': content
            })
            
        return jsonify({
            'status': 'success',
            'title': feed.feed.get('title', 'BigQuery Release Notes'),
            'description': feed.feed.get('description', 'Latest updates from Google BigQuery'),
            'releases': releases
        })
    except Exception as e:
        return jsonify({
            'status': 'error',
            'message': str(e)
        }), 500

if __name__ == '__main__':
    # Standard development port
    app.run(debug=True, port=5000)
