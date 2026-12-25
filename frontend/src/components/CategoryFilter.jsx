import React from 'react';
import { BAG_CATEGORIES } from '../utils/helpers';

export default function CategoryFilter({ activeCategory, onSelectCategory }) {
  return (
    <div className="category-tabs" role="tablist" aria-label="Bag categories">
      {BAG_CATEGORIES.map((cat) => (
        <button
          key={cat}
          type="button"
          role="tab"
          aria-selected={activeCategory === cat}
          className={`category-tab ${activeCategory === cat ? 'active' : ''}`}
          onClick={() => onSelectCategory(cat)}
        >
          {cat === 'All' ? 'All Bags' : cat}
        </button>
      ))}
    </div>
  );
}
