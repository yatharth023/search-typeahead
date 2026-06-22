/**
 * Suggestions — Dropdown list of typeahead suggestions
 * 
 * Renders search suggestions with formatted counts.
 * Supports keyboard highlighting and click submission.
 */

function formatCount(num) {
  if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
  if (num >= 1000) return num.toLocaleString('en-US');
  return num.toString();
}

function Suggestions({ suggestions, selectedIndex, onMouseEnter, onClick }) {
  if (!suggestions || suggestions.length === 0) return null;

  return (
    <ul className="suggestions-dropdown" role="listbox">
      {suggestions.map((suggestion, idx) => (
        <li
          key={`${suggestion.query}-${idx}`}
          className={`suggestion-item ${idx === selectedIndex ? 'suggestion-highlighted' : ''}`}
          role="option"
          aria-selected={idx === selectedIndex}
          onMouseDown={(e) => {
            e.preventDefault();
            onClick(suggestion);
          }}
          onMouseEnter={() => onMouseEnter(idx)}
        >
          <span className="suggestion-text">{suggestion.query}</span>
          <span className="suggestion-count">{formatCount(suggestion.count)}</span>
        </li>
      ))}
    </ul>
  );
}

export default Suggestions;
