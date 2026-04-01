import React, { useState, useEffect } from 'react';
import axios from 'axios';
import './App.css';

const API_BASE_URL = '/api';

function App() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    quantity: 0
  });
  const [editingId, setEditingId] = useState(null);

  // Fetch items
  const fetchItems = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await axios.get(`${API_BASE_URL}/items`);
      setItems(response.data);
    } catch (err) {
      setError('Failed to fetch items: ' + err.message);
      console.error('Error fetching items:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchItems();
    // Auto-refresh every 10 seconds
    const interval = setInterval(fetchItems, 10000);
    return () => clearInterval(interval);
  }, []);

  // Handle form submit
  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      if (editingId) {
        // Update existing item
        await axios.put(`${API_BASE_URL}/items/${editingId}`, formData);
      } else {
        // Create new item
        await axios.post(`${API_BASE_URL}/items`, formData);
      }
      
      // Reset form
      setFormData({ name: '', description: '', quantity: 0 });
      setEditingId(null);
      
      // Refresh items
      await fetchItems();
    } catch (err) {
      setError('Failed to save item: ' + err.message);
      console.error('Error saving item:', err);
    } finally {
      setLoading(false);
    }
  };

  // Handle edit
  const handleEdit = (item) => {
    setFormData({
      name: item.name,
      description: item.description || '',
      quantity: item.quantity
    });
    setEditingId(item._id);
  };

  // Handle delete
  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this item?')) {
      return;
    }

    setLoading(true);
    setError(null);

    try {
      await axios.delete(`${API_BASE_URL}/items/${id}`);
      await fetchItems();
    } catch (err) {
      setError('Failed to delete item: ' + err.message);
      console.error('Error deleting item:', err);
    } finally {
      setLoading(false);
    }
  };

  // Test error (for demo)
  const testError = async () => {
    try {
      await axios.get(`${API_BASE_URL}/error-test`);
    } catch (err) {
      setError('Test error triggered successfully! Check logs and metrics.');
    }
  };

  return (
    <div className="App">
      <header className="App-header">
        <h1>📦 Inventory Management</h1>
        <p className="subtitle">K8s Monitoring Demo</p>
      </header>

      <div className="container">
        {error && (
          <div className="alert alert-error">
            {error}
            <button onClick={() => setError(null)}>✕</button>
          </div>
        )}

        {/* Form */}
        <div className="card">
          <h2>{editingId ? 'Edit Item' : 'Add New Item'}</h2>
          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label>Name *</label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                required
                placeholder="Enter item name"
              />
            </div>

            <div className="form-group">
              <label>Description</label>
              <textarea
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Enter description (optional)"
                rows="3"
              />
            </div>

            <div className="form-group">
              <label>Quantity *</label>
              <input
                type="number"
                value={formData.quantity}
                onChange={(e) => setFormData({ ...formData, quantity: parseInt(e.target.value) || 0 })}
                required
                min="0"
              />
            </div>

            <div className="form-actions">
              <button type="submit" className="btn btn-primary" disabled={loading}>
                {loading ? 'Saving...' : editingId ? 'Update' : 'Add Item'}
              </button>
              {editingId && (
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    setEditingId(null);
                    setFormData({ name: '', description: '', quantity: 0 });
                  }}
                >
                  Cancel
                </button>
              )}
              <button
                type="button"
                className="btn btn-danger"
                onClick={testError}
              >
                Test Error
              </button>
            </div>
          </form>
        </div>

        {/* Items List */}
        <div className="card">
          <div className="card-header">
            <h2>Items List ({items.length})</h2>
            <button onClick={fetchItems} className="btn btn-secondary" disabled={loading}>
              {loading ? '⟳ Refreshing...' : '⟳ Refresh'}
            </button>
          </div>

          {loading && items.length === 0 ? (
            <div className="loading">Loading items...</div>
          ) : items.length === 0 ? (
            <div className="empty-state">
              <p>No items yet. Add your first item above!</p>
            </div>
          ) : (
            <div className="items-grid">
              {items.map((item) => (
                <div key={item._id} className="item-card">
                  <div className="item-header">
                    <h3>{item.name}</h3>
                    <span className="quantity-badge">Qty: {item.quantity}</span>
                  </div>
                  {item.description && (
                    <p className="item-description">{item.description}</p>
                  )}
                  <div className="item-meta">
                    <span className="item-date">
                      {new Date(item.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  <div className="item-actions">
                    <button
                      onClick={() => handleEdit(item)}
                      className="btn btn-sm btn-secondary"
                      disabled={loading}
                    >
                      ✏️ Edit
                    </button>
                    <button
                      onClick={() => handleDelete(item._id)}
                      className="btn btn-sm btn-danger"
                      disabled={loading}
                    >
                      🗑️ Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <footer className="footer">
          <p>
            🔍 <strong>Monitoring Stack:</strong> Prometheus + Loki + Grafana
          </p>
          <p className="footer-tip">
            💡 Tip: Open Grafana to see metrics and logs in real-time!
          </p>
        </footer>
      </div>
    </div>
  );
}

export default App;