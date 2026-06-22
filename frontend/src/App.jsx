/**
 * App — Main application layout
 * 
 * Renders SearchBox at the top with Trending section below.
 * Manages refetch trigger for trending after searches.
 */

import { useState, useCallback } from 'react';
import SearchBox from './components/SearchBox.jsx';
import Trending from './components/Trending.jsx';

function App() {
  const [trendingRefresh, setTrendingRefresh] = useState(0);

  const handleSearch = useCallback(() => {
    // Refresh trending after 1 second (to allow batch flush)
    setTimeout(() => setTrendingRefresh(n => n + 1), 1000);
  }, []);

  return (
    <div className="app">
      <header className="app-header">
        <h1>Search Typeahead</h1>
        <p className="app-subtitle">Type to search — suggestions appear instantly</p>
      </header>
      <main className="app-main">
        <SearchBox onSearch={handleSearch} />
        <Trending refreshTrigger={trendingRefresh} />
      </main>
    </div>
  );
}

export default App;
