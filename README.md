# Recipe Bulk Uploader for WordPress

A complete Node.js + React application to bulk upload recipes from CSV files to WordPress with ACF (Advanced Custom Fields) support. This application automatically downloads images from Wix URLs and uploads them to your WordPress media library.

## Features

✅ **Bulk Upload Recipes** - Upload multiple recipes at once from CSV files  
✅ **Category Selection** - Choose from 9 recipe categories  
✅ **Automatic Image Download** - Downloads images from Wix URLs automatically  
✅ **WordPress Integration** - Direct integration with WordPress REST API and ACF  
✅ **Progress Tracking** - Real-time upload progress and detailed results  
✅ **Error Handling** - Comprehensive error reporting for failed uploads  
✅ **Modern UI** - Beautiful, responsive React interface  

## Prerequisites

- Node.js (v14 or higher)
- npm or yarn
- WordPress site with:
  - REST API enabled
  - ACF (Advanced Custom Fields) plugin installed
  - ACF to REST API plugin installed
  - Custom Post Type "recipes" created
  - App Password generated for authentication

## Project Structure

```
recipe-uploader/
├── backend/
│   ├── server.js          # Express server with upload logic
│   ├── package.json       # Backend dependencies
│   ├── .env              # Environment variables
│   └── .gitignore
├── frontend/
│   ├── public/
│   │   └── index.html
│   ├── src/
│   │   ├── App.js        # Main React component
│   │   ├── App.css       # Styling
│   │   ├── index.js
│   │   └── index.css
│   ├── package.json      # Frontend dependencies
│   └── .gitignore
└── README.md
```

## Installation

### 1. Clone or Download the Project

```bash
cd recipe-uploader
```

### 2. Install Backend Dependencies

```bash
cd backend
npm install
```

### 3. Install Frontend Dependencies

```bash
cd ../frontend
npm install
```

### 4. Configure Environment Variables

Edit `backend/.env` with your WordPress credentials:

```env
PORT=5000
WP_URL=https://your-site.com
WP_USERNAME=your-username
WP_APP_PASSWORD=your-app-password
```

## WordPress Setup

### 1. Install Required Plugins

- **Advanced Custom Fields (ACF)** - For custom recipe fields
- **ACF to REST API** - To expose ACF fields via REST API

### 2. Create Custom Post Type

Add this to your theme's `functions.php`:

```php
function create_recipe_post_type() {
    register_post_type('recipes',
        array(
            'labels' => array(
                'name' => __('Recipes'),
                'singular_name' => __('Recipe')
            ),
            'public' => true,
            'has_archive' => true,
            'show_in_rest' => true,
            'supports' => array('title', 'editor', 'thumbnail'),
            'rewrite' => array('slug' => 'recipes'),
        )
    );
}
add_action('init', 'create_recipe_post_type');
```

### 3. Create Recipe Type Taxonomy

```php
function create_recipe_type_taxonomy() {
    register_taxonomy(
        'recipe_type',
        'recipes',
        array(
            'label' => __('Recipe Type'),
            'rewrite' => array('slug' => 'recipe-type'),
            'hierarchical' => true,
            'show_in_rest' => true,
        )
    );
}
add_action('init', 'create_recipe_type_taxonomy');
```

### 4. Create ACF Field Groups

Create an ACF field group for recipes with these fields:

- **recipe_category** (Select)
  - Field Name: `recipe_category`
  - Choices: breakfast_proteins, lunch_proteins, dinner_proteins, snacks, drinks, desserts, salads, side_dishes, soups

- **recipe_ingredients** (Textarea)
  - Field Name: `recipe_ingredients`

- **recipe_directions** (Textarea)
  - Field Name: `recipe_directions`

- **recipe_type_field** (Text)
  - Field Name: `recipe_type_field`

### 5. Generate App Password

1. Go to WordPress Admin → Users → Your Profile
2. Scroll down to "Application Passwords"
3. Enter a name (e.g., "Recipe Uploader")
4. Click "Add New Application Password"
5. Copy the generated password (format: `xxxx xxxx xxxx xxxx xxxx xxxx`)

## Running the Application

### Start Backend Server

```bash
cd backend
npm start
```

The server will start on `http://localhost:5000`

### Start Frontend Development Server

In a new terminal:

```bash
cd frontend
npm start
```

The React app will open at `http://localhost:3000`

## CSV File Format

Your CSV file must include these columns:

| Column Name | Required | Description |
|-------------|----------|-------------|
| Recipe Name | Yes | The name of the recipe |
| Recipe Ingredients | Yes | Ingredients list (can include line breaks) |
| Recipe Directions | Yes | Cooking instructions |
| Image | No | Wix image URL (wix:image://...) |
| Type of Breakfast Protein | No | Subcategory for the recipe |

### Example CSV Structure:

```csv
Type of Breakfast Protein,Recipe Name,Recipe Ingredients,Recipe Directions,Image
Eggs,Italian Over Easy,"2 Large Eggs, Olive Oil, Butter","In a nonstick pan add Olive oil...","wix:image://v1/ec7cf9_a928e4e740104c8aa44cdf47f4eb2bc8~mv2.jpg/20251001_073144.jpg"
```

## Usage Guide

1. **Open the Application**
   - Navigate to `http://localhost:3000`

2. **Select Category**
   - Choose from the dropdown (e.g., "Breakfast Proteins")

3. **Upload CSV File**
   - Click "Choose File" and select your CSV

4. **Upload Recipes**
   - Click "Upload Recipes"
   - Wait for the process to complete
   - View detailed results

5. **Check Results**
   - Green checkmarks = successful uploads
   - Red X marks = failed uploads with error messages
   - View recipe IDs for successful uploads

## Supported Recipe Categories

1. Breakfast Proteins
2. Lunch Proteins
3. Dinner Proteins
4. Snacks
5. Drinks
6. Desserts
7. Salads
8. Side Dishes
9. Soups

## How It Works

### Image Processing

1. **Wix URL Detection**: Detects Wix image URLs in format:
   ```
   wix:image://v1/{imageId}/{filename}
   ```

2. **URL Conversion**: Converts to downloadable URL:
   ```
   https://static.wixstatic.com/media/{imageId}/{filename}
   ```

3. **Download**: Downloads the image from Wix's CDN

4. **Upload**: Uploads to WordPress Media Library

5. **Attachment**: Sets as featured image for the recipe

### Recipe Upload Process

1. Parse CSV file
2. For each recipe:
   - Download image (if available)
   - Upload image to WordPress
   - Create recipe post
   - Assign category
   - Update ACF fields
   - Set featured image
3. Return detailed results

## Troubleshooting

### Images Not Uploading

- Check if image URLs are in correct Wix format
- Verify WordPress media upload permissions
- Check server disk space

### Authentication Errors

- Verify app password is correct (no spaces in .env)
- Ensure REST API is enabled
- Check WordPress user has proper permissions

### CSV Parsing Errors

- Ensure CSV is UTF-8 encoded
- Check for proper quote escaping
- Verify column names match exactly

### CORS Errors

- Backend and frontend must run on different ports
- Check proxy setting in frontend package.json

## API Endpoints

### GET `/api/categories`
Returns list of available recipe categories

### GET `/api/test`
Test endpoint to verify server is running

### POST `/api/upload-recipes`
Upload recipes from CSV file

**Parameters:**
- `csvFile` (file): CSV file
- `category` (string): Selected category

**Response:**
```json
{
  "success": true,
  "message": "Upload completed: 50 successful, 2 failed",
  "total": 52,
  "successful": 50,
  "failed": 2,
  "results": [...]
}
```

## Production Deployment

### Build Frontend

```bash
cd frontend
npm run build
```

### Serve Frontend from Backend

Update `backend/server.js` to serve React build:

```javascript
const path = require('path');

// Serve static files from React app
app.use(express.static(path.join(__dirname, '../frontend/build')));

// Serve React app for all other routes
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/build', 'index.html'));
});
```

### Environment Variables

Set production environment variables:
- Use production WordPress URL
- Use secure app password storage
- Configure proper CORS origins

## Security Considerations

1. **Never commit .env file** - Contains sensitive credentials
2. **Use App Passwords** - More secure than main WordPress password
3. **HTTPS Required** - Always use HTTPS in production
4. **Rate Limiting** - Consider adding rate limiting for API calls
5. **File Validation** - CSV files are validated before processing

## Performance Tips

- Process recipes in batches if uploading 100+ recipes
- Add delay between requests (currently 1 second)
- Monitor WordPress server resources
- Use WordPress caching plugins

## Contributing

Feel free to submit issues or pull requests for improvements.

## License

MIT License - feel free to use and modify as needed.

## Support

For issues or questions:
1. Check troubleshooting section
2. Review WordPress error logs
3. Check browser console for frontend errors
4. Check backend server logs for API errors

## Version History

- **v1.0.0** - Initial release
  - CSV upload functionality
  - Wix image download and upload
  - Category selection
  - ACF field integration
  - Progress tracking and results

---

**Made with ❤️ for WordPress recipe management**
