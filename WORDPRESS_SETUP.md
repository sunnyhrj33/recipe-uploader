# WordPress Setup Guide for Recipe Uploader

This guide walks you through setting up your WordPress site to work with the Recipe Uploader application.

## Prerequisites

- WordPress 5.0 or higher
- Admin access to WordPress
- Ability to edit theme files (or use Code Snippets plugin)

## Step 1: Install Required Plugins

### 1.1 Advanced Custom Fields (ACF)
1. Go to **Plugins → Add New**
2. Search for "Advanced Custom Fields"
3. Install and activate **Advanced Custom Fields** by WP Engine

### 1.2 ACF to REST API
1. Go to **Plugins → Add New**
2. Search for "ACF to REST API"
3. Install and activate **ACF to REST API**

## Step 2: Create Custom Post Type

You need to register a custom post type called "recipes". You can do this in three ways:

### Method A: Using Code Snippets Plugin (Recommended)

1. Install **Code Snippets** plugin
2. Go to **Snippets → Add New**
3. Title: "Register Recipe Post Type"
4. Paste this code:

```php
function create_recipe_post_type() {
    $labels = array(
        'name'               => 'Recipes',
        'singular_name'      => 'Recipe',
        'menu_name'          => 'Recipes',
        'add_new'            => 'Add New',
        'add_new_item'       => 'Add New Recipe',
        'edit_item'          => 'Edit Recipe',
        'new_item'           => 'New Recipe',
        'view_item'          => 'View Recipe',
        'search_items'       => 'Search Recipes',
        'not_found'          => 'No recipes found',
        'not_found_in_trash' => 'No recipes found in Trash'
    );

    $args = array(
        'labels'              => $labels,
        'public'              => true,
        'has_archive'         => true,
        'publicly_queryable'  => true,
        'show_ui'             => true,
        'show_in_menu'        => true,
        'show_in_rest'        => true, // Required for REST API
        'rest_base'           => 'recipes',
        'menu_icon'           => 'dashicons-food',
        'supports'            => array('title', 'editor', 'thumbnail', 'excerpt'),
        'rewrite'             => array('slug' => 'recipes'),
        'capability_type'     => 'post',
    );

    register_post_type('recipes', $args);
}
add_action('init', 'create_recipe_post_type');
```

5. Check "Run snippet everywhere"
6. Click **Save Changes and Activate**

### Method B: Using functions.php

1. Go to **Appearance → Theme File Editor**
2. Select **functions.php**
3. Add the code above at the end of the file
4. Click **Update File**

### Method C: Using a Plugin

1. Install **Custom Post Type UI** plugin
2. Go to **CPT UI → Add/Edit Post Types**
3. Configure:
   - Post Type Slug: `recipes`
   - Plural Label: `Recipes`
   - Singular Label: `Recipe`
   - Advanced Options → REST API → Enable

## Step 3: Create Recipe Type Taxonomy

### Using Code Snippets (Recommended)

1. Go to **Snippets → Add New**
2. Title: "Register Recipe Type Taxonomy"
3. Paste this code:

```php
function create_recipe_type_taxonomy() {
    $labels = array(
        'name'              => 'Recipe Types',
        'singular_name'     => 'Recipe Type',
        'search_items'      => 'Search Recipe Types',
        'all_items'         => 'All Recipe Types',
        'edit_item'         => 'Edit Recipe Type',
        'update_item'       => 'Update Recipe Type',
        'add_new_item'      => 'Add New Recipe Type',
        'new_item_name'     => 'New Recipe Type Name',
        'menu_name'         => 'Recipe Types',
    );

    $args = array(
        'hierarchical'      => true,
        'labels'            => $labels,
        'show_ui'           => true,
        'show_admin_column' => true,
        'query_var'         => true,
        'show_in_rest'      => true, // Required for REST API
        'rest_base'         => 'recipe_type',
        'rewrite'           => array('slug' => 'recipe-type'),
    );

    register_taxonomy('recipe_type', array('recipes'), $args);
}
add_action('init', 'create_recipe_type_taxonomy');
```

4. Check "Run snippet everywhere"
5. Click **Save Changes and Activate**

## Step 4: Create ACF Field Groups

1. Go to **Custom Fields → Field Groups**
2. Click **Add New**

### Field Group Configuration

**Field Group Title:** Recipe Details

**Location Rules:**
- Show this field group if: Post Type is equal to recipes

### Add Fields

Click **+ Add Field** for each of these:

#### Field 1: Recipe Category
- Field Label: `Recipe Category`
- Field Name: `recipe_category`
- Field Type: `Select`
- Choices (one per line):
  ```
  breakfast_proteins : Breakfast Proteins
  lunch_proteins : Lunch Proteins
  dinner_proteins : Dinner Proteins
  snacks : Snacks
  drinks : Drinks
  desserts : Desserts
  salads : Salads
  side_dishes : Side Dishes
  soups : Soups
  ```
- Default Value: (leave empty)
- Allow Null: Yes
- Show in REST API: Yes

#### Field 2: Recipe Ingredients
- Field Label: `Recipe Ingredients`
- Field Name: `recipe_ingredients`
- Field Type: `Textarea`
- Rows: 6
- Show in REST API: Yes

#### Field 3: Recipe Directions
- Field Label: `Recipe Directions`
- Field Name: `recipe_directions`
- Field Type: `Textarea`
- Rows: 8
- Show in REST API: Yes

#### Field 4: Recipe Type Field
- Field Label: `Recipe Type`
- Field Name: `recipe_type_field`
- Field Type: `Text`
- Show in REST API: Yes

### Save Field Group

Click **Publish** to save your field group.

## Step 5: Generate Application Password

1. Go to **Users → Your Profile**
2. Scroll down to **Application Passwords** section
3. Enter application name: `Recipe Uploader`
4. Click **Add New Application Password**
5. **IMPORTANT:** Copy the generated password immediately
   - Format: `xxxx xxxx xxxx xxxx xxxx xxxx`
   - You won't be able to see it again!
6. Save this password for the `.env` file

## Step 6: Configure Permalinks

1. Go to **Settings → Permalinks**
2. Select **Post name** or **Custom Structure**
3. Click **Save Changes**

This ensures clean URLs for your recipes.

## Step 7: Verify REST API Access

Test if your REST API is working:

1. Open in browser: `https://your-site.com/wp-json/wp/v2/recipes`
2. You should see JSON response (might be empty array if no recipes yet)

Test ACF endpoint:
1. Open: `https://your-site.com/wp-json/acf/v3/recipes`
2. Should return JSON response

If you get 404 errors:
- Check if permalinks are set correctly
- Re-save permalink settings
- Check .htaccess file permissions

## Step 8: Test Authentication

Use a tool like Postman or curl to test authentication:

```bash
curl -X GET https://your-site.com/wp-json/wp/v2/users/me \
  -u "username:app_password"
```

Replace:
- `username` with your WordPress username
- `app_password` with the generated app password (no spaces)

You should get your user details in JSON format.

## Common Issues and Solutions

### Issue: REST API returns 401 Unauthorized

**Solution:**
1. Verify app password is correct
2. Check username is correct
3. Ensure user has Administrator role
4. Try regenerating app password

### Issue: ACF fields not showing in REST API

**Solution:**
1. Ensure "Show in REST API" is enabled for all fields
2. Update ACF plugin to latest version
3. Check if ACF to REST API plugin is active

### Issue: Can't create recipes via API

**Solution:**
1. Check user permissions
2. Verify post type has `show_in_rest` enabled
3. Check .htaccess for REST API blocks

### Issue: Images not uploading

**Solution:**
1. Check uploads folder permissions (775)
2. Increase upload size limits in php.ini:
   ```
   upload_max_filesize = 64M
   post_max_size = 64M
   ```
3. Check disk space on server

## Security Considerations

1. **Never share your app password**
2. **Use HTTPS** for all API requests
3. **Regularly rotate** app passwords
4. **Monitor** API usage in WordPress logs
5. **Limit** user permissions to only what's needed

## Verify Setup Checklist

- [ ] ACF plugin installed and activated
- [ ] ACF to REST API plugin installed and activated
- [ ] Custom post type "recipes" created
- [ ] Recipe Type taxonomy created
- [ ] ACF field group created with all 4 fields
- [ ] All fields have "Show in REST API" enabled
- [ ] Application password generated
- [ ] Permalinks configured
- [ ] REST API endpoints accessible
- [ ] Authentication tested and working

## Next Steps

Once WordPress is fully configured:

1. Update `backend/.env` with your credentials
2. Run the uploader application
3. Upload your first CSV file
4. Verify recipes appear in WordPress admin

## Need Help?

If you encounter issues:
1. Check WordPress error logs
2. Enable WordPress debugging
3. Verify all plugins are up to date
4. Test REST API endpoints manually
5. Check server PHP error logs

---

**Your WordPress site is now ready for bulk recipe uploads!** 🎉
