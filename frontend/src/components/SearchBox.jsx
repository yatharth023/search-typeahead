/**
 * SearchBox — Debounced search input with typeahead suggestions
 * 
 * Features:
 * - 300ms debounce before API call
 * - Keyboard navigation (ArrowUp/Down, Enter, Escape)
 * - Suggestion dropdown with count display
 * - POST /search on submit
 */

import { useState, useEffect, useRef, useCallback } from 'react';
import Suggestions from './Suggestions.jsx';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3001';

function SearchBox({ onSearch }) {
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [selectedIndex, setSelectedIndex] = useState(-1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [searchedQuery, setSearchedQuery] = useState(null);
  const [showSuggestions, setShowSuggestions] = useState(false);

  const inputRef = useRef(null);
  const debounceRef = useRef(null);
  const abortRef = useRef(null);

  // Fetch suggestions with debounce
  const fetchSuggestions = useCallback((prefix) => {
    // Cancel previous request
    if (abortRef.current) {
      abortRef.current.abort();
    }

    if (!prefix.trim()) {
      setSuggestions([]);
      setShowSuggestions(false);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    const controller = new AbortController();
    abortRef.current = controller;

    fetch(`${API_BASE}/suggest?q=${encodeURIComponent(prefix)}`, {
      signal: controller.signal
    })
      .then(res => {
        if (!res.ok) throw new Error('Failed to fetch suggestions');
        return res.json();
      })
      .then(data => {
        setSuggestions(data);
        setShowSuggestions(true);
        setSelectedIndex(-1);
        setLoading(false);
      })
      .catch(err => {
        if (err.name === 'AbortError') return;
        setError('Could not load suggestions');
        setSuggestions([]);
        setLoading(false);
      });
  }, []);

  // Debounced input handler
  const handleInputChange = (e) => {
    const value = e.target.value;
    setQuery(value);
    setSearchedQuery(null);

    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }

    debounceRef.current = setTimeout(() => {
      fetchSuggestions(value);
    }, 300);
  };

  // Submit a search query
  const submitSearch = useCallback((searchTerm) => {
    if (!searchTerm.trim()) return;

    fetch(`${API_BASE}/search`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: searchTerm })
    })
      .then(res => {
        if (!res.ok) throw new Error('Search failed');
        return res.json();
      })
      .then(() => {
        setSearchedQuery(searchTerm);
        setSuggestions([]);
        setShowSuggestions(false);
        setQuery(searchTerm);
        if (onSearch) onSearch();
      })
      .catch(err => {
        console.error('Search error:', err);
      });
  }, [onSearch]);

  // Keyboard navigation
  const handleKeyDown = (e) => {
    if (!showSuggestions || suggestions.length === 0) {
      if (e.key === 'Enter') {
        submitSearch(query);
      }
      return;
    }

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setSelectedIndex(prev => 
          prev < suggestions.length - 1 ? prev + 1 : 0
        );
        break;
      case 'ArrowUp':
        e.preventDefault();
        setSelectedIndex(prev => 
          prev > 0 ? prev - 1 : suggestions.length - 1
        );
        break;
      case 'Enter':
        e.preventDefault();
        if (selectedIndex >= 0 && selectedIndex < suggestions.length) {
          submitSearch(suggestions[selectedIndex].query);
        } else {
          submitSearch(query);
        }
        break;
      case 'Escape':
        setShowSuggestions(false);
        setSelectedIndex(-1);
        break;
    }
  };

  // Handle suggestion click
  const handleSuggestionClick = (suggestion) => {
    submitSearch(suggestion.query);
  };

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      if (abortRef.current) abortRef.current.abort();
    };
  }, []);

  return (
    <div className="search-box-container">
      <div className="search-input-wrapper">
        <input
          ref={inputRef}
          type="text"
          className="search-input"
          placeholder="Search here..."
          value={query}
          onChange={handleInputChange}
          onKeyDown={handleKeyDown}
          onFocus={() => {
            if (suggestions.length > 0) setShowSuggestions(true);
          }}
          onBlur={() => {
            // Delay to allow click on suggestion
            setTimeout(() => setShowSuggestions(false), 200);
          }}
          aria-label="Search"
          autoComplete="off"
        />
        <button
          className="search-button"
          onClick={() => submitSearch(query)}
          aria-label="Search"
        >
          Search
        </button>
      </div>

      {loading && (
        <div className="search-spinner">
          <span className="spinner" />
        </div>
      )}

      {error && (
        <div className="search-error">{error}</div>
      )}

      {showSuggestions && suggestions.length > 0 && (
        <Suggestions
          suggestions={suggestions}
          selectedIndex={selectedIndex}
          onMouseEnter={setSelectedIndex}
          onClick={handleSuggestionClick}
        />
      )}

      {searchedQuery && (
        <div className="search-result">
          Searched: <strong>{searchedQuery}</strong>
        </div>
      )}
    </div>
  );
}

export default SearchBox;
