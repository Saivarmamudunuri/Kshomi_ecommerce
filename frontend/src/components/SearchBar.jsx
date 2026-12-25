import React from 'react';

export default function SearchBar({ value, onChange, placeholder = 'Search mandala, sunflower, lunch...' }) {
  return (
    <div className="search-box">
      <i className="fa-solid fa-magnifying-glass search-icon" aria-hidden="true" />
      <input
        type="search"
        className="search-input"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label="Search bags"
      />
      {value && (
        <button
          type="button"
          className="search-clear"
          style={{ display: 'block' }}
          onClick={() => onChange('')}
          aria-label="Clear search"
        >
          <i className="fa-solid fa-xmark" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
