import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import './App.css';

function App() {
  const [categories, setCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const [csvPreview, setCsvPreview] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [jobStatus, setJobStatus] = useState(null);
  const [progressMessage, setProgressMessage] = useState('');
  const [results, setResults] = useState(null);
  const [error, setError] = useState('');
  const pollTimerRef = useRef(null);
  const pollingInFlightRef = useRef(false);

  useEffect(() => {
    // Fetch available categories
    axios.get('/api/categories')
      .then(response => {
        setCategories(response.data);
      })
      .catch(error => {
        console.error('Error fetching categories:', error);
      });
  }, []);

  useEffect(() => {
    return () => {
      if (pollTimerRef.current) {
        clearInterval(pollTimerRef.current);
      }
    };
  }, []);

  const stopPolling = () => {
    if (pollTimerRef.current) {
      clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  };

  const analyzeCsvFile = async (file) => {
    setPreviewLoading(true);
    setCsvPreview(null);

    const formData = new FormData();
    formData.append('csvFile', file);

    try {
      const response = await axios.post('/api/csv-preview', formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      });

      setCsvPreview({
        rowCount: response.data.rowCount || 0,
        headers: response.data.headers || []
      });
    } catch (previewError) {
      console.error('Error previewing CSV:', previewError);
      setError(previewError.response?.data?.message || 'Unable to read CSV file. Please check format and try again.');
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleFileChange = (event) => {
    const file = event.target.files[0];

    setResults(null);
    setJobStatus(null);
    setProgressMessage('');
    setCsvPreview(null);

    if (file && file.name.endsWith('.csv')) {
      setSelectedFile(file);
      setError('');
      analyzeCsvFile(file);
    } else {
      setError('Please select a valid CSV file');
      setSelectedFile(null);
    }
  };

  const handleCategoryChange = (event) => {
    setSelectedCategory(event.target.value);
  };

  const selectedCategoryDetails = categories.find((category) => category.slug === selectedCategory);

  const buildResultsPayload = (job) => ({
    successful: job.successful,
    failed: job.failed,
    total: job.total,
    results: job.results || [],
    message: job.message
  });

  const pollJobStatus = async (jobId) => {
    if (pollingInFlightRef.current) {
      return;
    }

    pollingInFlightRef.current = true;

    try {
      const response = await axios.get(`/api/upload-recipes/status/${jobId}`);
      const job = response.data.job;

      setJobStatus(job);
      setProgressMessage(job.message || 'Processing upload...');

      if (job.status === 'completed' || job.status === 'failed') {
        stopPolling();
        setUploading(false);
        setResults(buildResultsPayload(job));

        if (job.status === 'failed') {
          setError(job.message || 'Upload failed. Please try again.');
        }
      }
    } catch (statusError) {
      console.error('Error polling upload status:', statusError);
      stopPolling();
      setUploading(false);
      setError(statusError.response?.data?.message || 'Lost connection while tracking upload status.');
    } finally {
      pollingInFlightRef.current = false;
    }
  };

  const startPolling = (jobId) => {
    stopPolling();

    pollJobStatus(jobId);

    pollTimerRef.current = setInterval(() => {
      pollJobStatus(jobId);
    }, 1500);
  };

  const handleUpload = async () => {
    if (!selectedFile) {
      setError('Please select a CSV file');
      return;
    }

    if (!selectedCategory) {
      setError('Please select a category');
      return;
    }

    if (csvPreview && csvPreview.rowCount === 0) {
      setError('This CSV has no rows to upload.');
      return;
    }

    setUploading(true);
    setProgressMessage('Starting upload job...');
    setJobStatus(null);
    setResults(null);
    setError('');

    const formData = new FormData();
    formData.append('csvFile', selectedFile);
    formData.append('category', selectedCategory);

    try {
      const response = await axios.post('/api/upload-recipes/start', formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      });

      const { jobId, total } = response.data;
      setProgressMessage(`Upload started. ${total} rows queued.`);
      startPolling(jobId);
    } catch (uploadError) {
      console.error('Error uploading recipes:', uploadError);
      setError(uploadError.response?.data?.message || 'Error uploading recipes. Please try again.');
      setProgressMessage('');
      setUploading(false);
    } finally {
      // keep controls disabled while background job is running
    }
  };

  const progressPercent = jobStatus?.progressPercent || 0;
  const currentRowLabel = jobStatus
    ? `${jobStatus.processed}/${jobStatus.total} rows processed`
    : csvPreview
      ? `0/${csvPreview.rowCount} rows processed`
      : '';

  return (
    <div className="App">
      <div className="container">
        <header className="header">
          <h1>Recipe Bulk Uploader</h1>
          <p className="subtitle">Upload recipes to WordPress from CSV files</p>
        </header>

        <div className="upload-section">
          <div className="form-group">
            <label htmlFor="category-select">Select Recipe Category:</label>
            <select
              id="category-select"
              value={selectedCategory}
              onChange={handleCategoryChange}
              disabled={uploading}
              className="select-input"
            >
              <option value="">-- Select Category --</option>
              {categories.map(category => (
                <option key={category.slug} value={category.slug}>
                  {category.label}
                </option>
              ))}
            </select>
            {selectedCategoryDetails && (
              <p className="category-route">
                Recipes will be assigned to: {selectedCategoryDetails.url}
              </p>
            )}
          </div>

          <div className="form-group">
            <label htmlFor="csv-file-input">Select CSV File:</label>
            <input
              id="csv-file-input"
              type="file"
              accept=".csv"
              onChange={handleFileChange}
              disabled={uploading}
              className="file-input"
            />
            {selectedFile && (
              <p className="file-info">
                Selected: {selectedFile.name} ({(selectedFile.size / 1024).toFixed(2)} KB)
              </p>
            )}
            {previewLoading && (
              <p className="file-info">Reading CSV rows...</p>
            )}
            {csvPreview && !previewLoading && (
              <div className="csv-preview">
                <p className="file-info strong">Rows detected: {csvPreview.rowCount}</p>
                {csvPreview.headers.length > 0 && (
                  <p className="file-info">Detected columns: {csvPreview.headers.join(', ')}</p>
                )}
              </div>
            )}
          </div>

          {error && (
            <div className="error-message">
              {error}
            </div>
          )}

          <button
            onClick={handleUpload}
            disabled={uploading || previewLoading || !selectedFile || !selectedCategory}
            className="upload-button"
          >
            {uploading ? 'Uploading...' : 'Start Upload'}
          </button>

          {(progressMessage || jobStatus) && (
            <div className="progress-card">
              <p className="progress-message">{progressMessage || 'Preparing upload...'}</p>
              {(uploading || jobStatus) && (
                <>
                  <div className="progress-bar">
                    <div className="progress-fill" style={{ width: `${progressPercent}%` }} />
                  </div>
                  <div className="progress-meta">
                    <span>{currentRowLabel}</span>
                    <span>{progressPercent}%</span>
                  </div>
                  {jobStatus?.currentTitle && (
                    <p className="current-title">Current: {jobStatus.currentTitle}</p>
                  )}
                </>
              )}
            </div>
          )}
        </div>

        {results && (
          <div className="results-section">
            <h2>Upload Results</h2>
            <div className="stats">
              <div className="stat-card success">
                <div className="stat-number">{results.successful}</div>
                <div className="stat-label">Successful</div>
              </div>
              <div className="stat-card failed">
                <div className="stat-number">{results.failed}</div>
                <div className="stat-label">Failed</div>
              </div>
              <div className="stat-card total">
                <div className="stat-number">{results.total}</div>
                <div className="stat-label">Total</div>
              </div>
            </div>

            <div className="results-details">
              <h3>Detailed Results</h3>
              <div className="results-list">
                {results.results.map((result, index) => (
                  <div
                    key={index}
                    className={`result-item ${result.success ? 'success' : 'error'}`}
                  >
                    <span className="result-icon">
                      {result.success ? '✓' : '✗'}
                    </span>
                    <span className="result-title">{result.title}</span>
                    {result.success && result.id && (
                      <span className="result-id">ID: {result.id}</span>
                    )}
                    {result.success && result.warnings && result.warnings.length > 0 && (
                      <span className="result-warning">{result.warnings.join(' ')}</span>
                    )}
                    {!result.success && result.error && (
                      <span className="result-error">{result.error}</span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        <footer className="footer">
          <p>WordPress Recipe Uploader v1.0</p>
          <p className="instructions">
            <strong>Instructions:</strong>
            <br />
            1. Select the recipe category
            <br />
            Recipes will be uploaded into the exact WordPress recipe-category route you select above.
            <br />
            2. Choose your CSV file (must include: Recipe Name, Recipe Ingredients, Recipe Directions, Image)
            <br />
            3. Click "Upload Recipes" and wait for the process to complete
            <br />
            4. Images from Wix URLs will be automatically downloaded and uploaded
          </p>
        </footer>
      </div>
    </div>
  );
}

export default App;
