# Quick Start Guide

## 1. Install Dependencies

### Option A: Automatic Setup (Linux/Mac)
```bash
chmod +x setup.sh
./setup.sh
```

### Option B: Manual Setup
```bash
# Install backend
cd backend
npm install

# Install frontend
cd ../frontend
npm install
```

## 2. Configure WordPress Credentials

Edit `backend/.env`:
```env
PORT=5000
WP_URL=https://dimgrey-fly-412522.hostingersite.com
WP_USERNAME=recipes
WP_APP_PASSWORD=KroQ uAWA GIdu 8L9m JvfZ ndvL
```

## 3. Start the Application

### Terminal 1: Start Backend
```bash
cd backend
npm start
```
Server runs at: http://localhost:5000

### Terminal 2: Start Frontend
```bash
cd frontend
npm start
```
App opens at: http://localhost:3000

## 4. Upload Recipes

1. Open http://localhost:3000
2. Select category (e.g., "Breakfast Proteins")
3. Choose your CSV file
4. Click "Upload Recipes"
5. Wait for completion and view results

## CSV File Requirements

Your CSV must have these columns:
- **Recipe Name** (required)
- **Recipe Ingredients** (required)
- **Recipe Directions** (required)
- **Image** (optional - Wix URL format)
- **Type of Breakfast Protein** (optional)

## Example CSV Row

```csv
Type of Breakfast Protein,Recipe Name,Recipe Ingredients,Recipe Directions,Image
Eggs,Italian Over Easy,"2 Eggs, Olive Oil","Cook eggs...","wix:image://v1/ec7cf9_abc123..."
```

## Troubleshooting

### Backend won't start
- Check if port 5000 is available
- Verify .env file exists and has correct credentials

### Frontend won't start
- Check if port 3000 is available
- Verify package.json has correct proxy setting

### Images not uploading
- Verify Wix URLs are in correct format
- Check WordPress media upload permissions
- Ensure enough disk space on WordPress server

### Authentication errors
- Verify app password (no spaces in .env)
- Check WordPress user permissions
- Ensure REST API is enabled

## Need Help?

See full README.md for:
- WordPress setup instructions
- ACF field configuration
- API documentation
- Production deployment guide
