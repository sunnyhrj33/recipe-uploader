const express = require('express');
const cors = require('cors');
const multer = require('multer');
const csv = require('csv-parser');
const fs = require('fs');
const axios = require('axios');
const FormData = require('form-data');
const path = require('path');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());

// Configure multer for file uploads
const upload = multer({ dest: 'uploads/' });

// WordPress Configuration
const DEFAULT_WP_URL = 'https://dimgrey-fly-412522.hostingersite.com';
const DEFAULT_WP_USERNAME = 'recipes';
const DEFAULT_WP_APP_PASSWORD = 'KroQ uAWA GIdu 8L9m JvfZ ndvL';

const WP_URL = String(process.env.WP_URL || DEFAULT_WP_URL).replace(/\/$/, '');
const WP_USERNAME = String(process.env.WP_USERNAME || DEFAULT_WP_USERNAME).trim();
const WP_APP_PASSWORD = String(process.env.WP_APP_PASSWORD || DEFAULT_WP_APP_PASSWORD).replace(/\s+/g, '');
const WP_AUTH = WP_USERNAME && WP_APP_PASSWORD
  ? Buffer.from(`${WP_USERNAME}:${WP_APP_PASSWORD}`).toString('base64')
  : null;
const WP_RECIPE_REST_BASE = 'recipe';

const RECIPE_CATEGORY_OPTIONS = [
  {
    label: 'Vegetables',
    slug: 'vegetables',
    url: `${WP_URL}/recipe-category/vegetables/`
  },
  {
    label: 'Starches/Carbs',
    slug: 'starches-carbs',
    url: `${WP_URL}/recipe-category/starches-carbs/`
  },
  {
    label: 'Pre-Workout Protein w/ Fruit',
    slug: 'pre-workout-protein-w-fruit',
    url: `${WP_URL}/recipe-category/pre-workout-protein-w-fruit/`
  },
  {
    label: 'Pre-Workout Low-Carb Protein',
    slug: 'pre-workout-low-carb-protein',
    url: `${WP_URL}/recipe-category/pre-workout-low-carb-protein/`
  },
  {
    label: 'Pre-Workout Coffee',
    slug: 'pre-workout-coffee',
    url: `${WP_URL}/recipe-category/pre-workout-coffee/`
  },
  {
    label: 'Lunch/Dinner Proteins',
    slug: 'lunch-dinner-proteins',
    url: `${WP_URL}/recipe-category/lunch-dinner-proteins/`
  },
  {
    label: 'Green Drinks',
    slug: 'green-drinks',
    url: `${WP_URL}/recipe-category/green-drinks/`
  },
  {
    label: 'Evening Low-Carb Snacks',
    slug: 'evening-low-carb-snacks',
    url: `${WP_URL}/recipe-category/evening-low-carb-snacks/`
  },
  {
    label: 'Breakfast Proteins',
    slug: 'breakfast-proteins',
    url: `${WP_URL}/recipe-category/breakfast-proteins/`
  }
];

const RECIPE_CATEGORY_BY_SLUG = new Map(
  RECIPE_CATEGORY_OPTIONS.map((category) => [category.slug, category])
);

const RECIPE_CATEGORY_BY_LABEL = new Map(
  RECIPE_CATEGORY_OPTIONS.map((category) => [category.label.toLowerCase(), category])
);

const NON_RECIPE_FIELD_NAMES = new Set([
  'ID',
  'Created Date',
  'Updated Date',
  'Owner'
]);

function getTrimmedValue(value) {
  if (value === undefined || value === null) {
    return '';
  }

  return String(value).trim();
}

function normalizeFieldName(fieldName) {
  return String(fieldName || '')
    .replace(/^\uFEFF/, '')
    .trim()
    .replace(/^"+|"+$/g, '')
    .trim();
}

function findFieldName(recipeData, matchers) {
  const fieldNames = Object.keys(recipeData || {});

  for (const fieldName of fieldNames) {
    const normalizedFieldName = normalizeFieldName(fieldName);

    if (matchers.some((matcher) => matcher(normalizedFieldName))) {
      return fieldName;
    }
  }

  return null;
}

function findFieldValue(recipeData, matchers) {
  const fieldName = findFieldName(recipeData, matchers);
  return fieldName ? getTrimmedValue(recipeData[fieldName]) : '';
}

function isMetadataField(fieldName) {
  return NON_RECIPE_FIELD_NAMES.has(normalizeFieldName(fieldName));
}

function isTitleField(fieldName) {
  return /^recipe name$/i.test(fieldName)
    || /^name$/i.test(fieldName)
    || /^title$/i.test(fieldName)
    || /^name of /i.test(fieldName)
    || /recipe title/i.test(fieldName);
}

function isIngredientsField(fieldName) {
  return /^recipe ingredients$/i.test(fieldName)
    || /^ingredients$/i.test(fieldName);
}

function isDirectionsField(fieldName) {
  return /^recipe directions$/i.test(fieldName)
    || /^directions$/i.test(fieldName)
    || /^instructions$/i.test(fieldName);
}

function isImageField(fieldName) {
  return /^image$/i.test(fieldName)
    || /^image url$/i.test(fieldName);
}

function isRecipeTypeField(fieldName) {
  return /^type of /i.test(fieldName)
    || / type$/i.test(fieldName)
    || /^type$/i.test(fieldName)
    || /^recipe type$/i.test(fieldName);
}

function normalizeRecipeData(recipeData) {
  const title = findFieldValue(recipeData, [isTitleField])
    || findFieldValue(recipeData, [
      (fieldName) => !isMetadataField(fieldName)
        && !isIngredientsField(fieldName)
        && !isDirectionsField(fieldName)
        && !isImageField(fieldName)
        && !isRecipeTypeField(fieldName)
    ]);

  const ingredients = findFieldValue(recipeData, [isIngredientsField]);
  const directions = findFieldValue(recipeData, [isDirectionsField])
    || findFieldValue(recipeData, [
      (fieldName) => /^recipe ingredients_\d+$/i.test(fieldName)
    ]);
  const imageUrl = findFieldValue(recipeData, [isImageField]);
  const recipeType = findFieldValue(recipeData, [
    (fieldName) => isRecipeTypeField(fieldName)
      && !/^updated type$/i.test(fieldName)
      && !/^created type$/i.test(fieldName)
  ]) || findFieldValue(recipeData, [
    (fieldName) => /^starches\s*\/\s*carbs$/i.test(fieldName)
  ]) || findFieldValue(recipeData, [
    (fieldName) => !isMetadataField(fieldName)
      && !isTitleField(fieldName)
      && !isIngredientsField(fieldName)
      && !isDirectionsField(fieldName)
      && !isImageField(fieldName)
      && getTrimmedValue(recipeData[fieldName])
      && getTrimmedValue(recipeData[fieldName]) !== title
  ]);

  return {
    title,
    ingredients,
    directions,
    imageUrl,
    recipeType,
    postContent: ingredients || directions || ''
  };
}

function getRecipeDisplayTitle(recipeData, fallbackLabel = 'Untitled Recipe') {
  const normalizedRecipe = normalizeRecipeData(recipeData);
  return normalizedRecipe.title || fallbackLabel;
}

function normalizeToken(value) {
  return getTrimmedValue(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function tokenize(value) {
  const normalized = normalizeToken(value);
  if (!normalized) {
    return [];
  }

  return normalized
    .split(/\s+/)
    .filter(Boolean)
    .map((token) => token.replace(/(es|s)$/i, ''));
}

function getCategoryHintTokens(categorySlug) {
  const tokenSet = new Set(tokenize(categorySlug));

  const hintMap = {
    vegetables: ['vegetable', 'vegtable', 'veggie'],
    'starches-carbs': ['starch', 'carb', 'rice', 'pasta', 'potato', 'yam'],
    'pre-workout-protein-w-fruit': ['pre', 'workout', 'protein', 'fruit'],
    'pre-workout-low-carb-protein': ['pre', 'workout', 'low', 'carb', 'protein'],
    'pre-workout-coffee': ['pre', 'workout', 'coffee'],
    'lunch-dinner-proteins': ['lunch', 'dinner', 'protein'],
    'green-drinks': ['green', 'drink', 'juice'],
    'evening-low-carb-snacks': ['evening', 'snack', 'low', 'carb'],
    'breakfast-proteins': ['breakfast', 'protein']
  };

  for (const token of hintMap[categorySlug] || []) {
    tokenSet.add(token);
  }

  return Array.from(tokenSet);
}

function getAllKnownCategoryTokens() {
  const tokenSet = new Set();

  for (const option of RECIPE_CATEGORY_OPTIONS) {
    for (const token of getCategoryHintTokens(option.slug)) {
      tokenSet.add(token);
    }
  }

  return Array.from(tokenSet);
}

const ALL_KNOWN_CATEGORY_TOKENS = getAllKnownCategoryTokens();

function getSchemaEnumOptions(fieldSchema) {
  if (!fieldSchema || typeof fieldSchema !== 'object') {
    return [];
  }

  if (Array.isArray(fieldSchema.enum)) {
    return fieldSchema.enum;
  }

  if (fieldSchema.items && Array.isArray(fieldSchema.items.enum)) {
    return fieldSchema.items.enum;
  }

  return [];
}

function mapValueToEnumOption(rawValue, enumOptions) {
  const value = getTrimmedValue(rawValue);
  if (!value || !Array.isArray(enumOptions) || enumOptions.length === 0) {
    return null;
  }

  const direct = enumOptions.find((option) => getTrimmedValue(option).toLowerCase() === value.toLowerCase());
  if (direct) {
    return direct;
  }

  const singularValue = value.replace(/(es|s)$/i, '');
  const normalizedTarget = normalizeToken(singularValue);

  const fuzzy = enumOptions.find((option) => {
    const normalizedOption = normalizeToken(option).replace(/(es|s)$/i, '');
    return normalizedOption === normalizedTarget;
  });

  if (fuzzy) {
    return fuzzy;
  }

  const otherOption = enumOptions.find((option) => /^other$/i.test(getTrimmedValue(option)));
  return otherOption || null;
}

function coerceValueForAcfField(rawValue, fieldSchema) {
  const value = getTrimmedValue(rawValue);
  if (!value) {
    return null;
  }

  const enumOptions = getSchemaEnumOptions(fieldSchema);
  const mappedEnumValue = mapValueToEnumOption(value, enumOptions);

  if (fieldSchema?.type === 'array') {
    const selectedValue = mappedEnumValue || value;
    return selectedValue ? [selectedValue] : null;
  }

  if (mappedEnumValue) {
    return mappedEnumValue;
  }

  return value;
}

function scoreAcfFieldCandidate(fieldName, categoryTokens, kind, fieldSchema) {
  const key = normalizeToken(fieldName);
  let score = 0;

  if (kind === 'direction') {
    if (/direction|directions|instruction/.test(key)) {
      score += 6;
    }
    if (/^direction$/.test(key)) {
      score += 3;
    }
  }

  if (kind === 'type') {
    if (/type/.test(key)) {
      score += 6;
    }
    if (/protein|snack|starch|carb|vegtable|vegetable|fruit|coffee|drink/.test(key)) {
      score += 2;
    }
    if (getSchemaEnumOptions(fieldSchema).length > 0) {
      score += 3;
    }
  }

  for (const token of categoryTokens) {
    if (token && key.includes(token)) {
      score += 3;
    }
  }

  for (const token of ALL_KNOWN_CATEGORY_TOKENS) {
    if (!categoryTokens.includes(token) && token && key.includes(token)) {
      score -= 2;
    }
  }

  return score;
}

function inferDynamicAcfMapping(category, normalizedRecipe, acfSchema) {
  const schemaEntries = Object.entries(acfSchema || {});
  const categoryTokens = getCategoryHintTokens(category.slug);

  const directionCandidates = schemaEntries
    .filter(([fieldName]) => /direction|directions|instruction/.test(normalizeToken(fieldName)))
    .map(([fieldName, fieldSchema]) => ({
      fieldName,
      fieldSchema,
      score: scoreAcfFieldCandidate(fieldName, categoryTokens, 'direction', fieldSchema)
    }))
    .sort((a, b) => b.score - a.score);

  const typeCandidates = schemaEntries
    .filter(([fieldName, fieldSchema]) => {
      const normalizedFieldName = normalizeToken(fieldName);
      return /type|protein|snack|starch|carb|vegtable|vegetable|fruit|coffee|drink/.test(normalizedFieldName)
        || getSchemaEnumOptions(fieldSchema).length > 0;
    })
    .map(([fieldName, fieldSchema]) => ({
      fieldName,
      fieldSchema,
      score: scoreAcfFieldCandidate(fieldName, categoryTokens, 'type', fieldSchema)
    }))
    .sort((a, b) => b.score - a.score);

  const directionFieldCandidate = directionCandidates.length > 0 ? directionCandidates[0] : null;
  const typeField = typeCandidates.length > 0 ? typeCandidates[0] : null;

  return {
    directionField: directionFieldCandidate?.fieldName || null,
    directionFieldSchema: directionFieldCandidate?.fieldSchema || null,
    typeField: typeField?.fieldName || null,
    typeFieldSchema: typeField?.fieldSchema || null,
    sampleRecipeType: normalizedRecipe.recipeType || '',
    debug: {
      topDirectionCandidates: directionCandidates.slice(0, 3).map((candidate) => candidate.fieldName),
      topTypeCandidates: typeCandidates.slice(0, 3).map((candidate) => candidate.fieldName)
    }
  };
}

function buildAcfFieldsFromResolver(normalizedRecipe, acfResolver) {
  const fields = {};

  if (acfResolver?.directionField && normalizedRecipe.directions) {
    const directionValue = coerceValueForAcfField(normalizedRecipe.directions, acfResolver.directionFieldSchema);
    if (directionValue !== null) {
      fields[acfResolver.directionField] = directionValue;
    }
  }

  if (acfResolver?.typeField && normalizedRecipe.recipeType) {
    const typeValue = coerceValueForAcfField(normalizedRecipe.recipeType, acfResolver.typeFieldSchema);
    if (typeValue !== null) {
      fields[acfResolver.typeField] = typeValue;
    }
  }

  return fields;
}

function createAcfExposureError() {
  const error = new Error('The WordPress recipe endpoint exposes an empty ACF schema, so custom field values cannot be written through REST.');
  error.code = 'acf_not_exposed';
  return error;
}

function createAcfWriteMismatchError(fieldName, expectedValue, actualValue) {
  const error = new Error(`WordPress did not persist ACF field ${fieldName}. Expected ${expectedValue || '<empty>'} but received ${actualValue || '<empty>'}.`);
  error.code = 'acf_write_mismatch';
  return error;
}

const writableAcfFieldCache = new Map();

async function getWritableAcfFieldSchema(postId) {
  const cacheKey = `${WP_RECIPE_REST_BASE}:${postId}`;

  if (writableAcfFieldCache.has(cacheKey)) {
    return writableAcfFieldCache.get(cacheKey);
  }

  const response = await axios({
    method: 'OPTIONS',
    url: `${WP_URL}/wp-json/wp/v2/${WP_RECIPE_REST_BASE}/${postId}`,
    headers: getWordPressHeaders()
  });

  const acfProperties = response.data?.schema?.properties?.acf?.properties
    || response.data?.endpoints?.find((endpoint) => Array.isArray(endpoint.methods) && endpoint.methods.includes('POST'))?.args?.acf?.properties
    || {};

  writableAcfFieldCache.set(cacheKey, acfProperties);
  return acfProperties;
}

async function getWritableAcfFieldNames(postId) {
  const schema = await getWritableAcfFieldSchema(postId);
  return Object.keys(schema || {});
}

function filterWritableAcfFields(acfFields, writableFieldNames) {
  return Object.fromEntries(
    Object.entries(acfFields).filter(([fieldName, fieldValue]) => {
      if (!writableFieldNames.includes(fieldName)) {
        return false;
      }

      return fieldValue !== undefined && fieldValue !== null && String(fieldValue).trim() !== '';
    })
  );
}

function validatePersistedAcfFields(acfData, expectedFields) {
  if (!acfData || typeof acfData !== 'object' || Array.isArray(acfData)) {
    throw createAcfExposureError();
  }

  for (const [fieldName, expectedValue] of Object.entries(expectedFields)) {
    const actualValue = acfData[fieldName];
    const normalizedActualValue = Array.isArray(actualValue)
      ? actualValue.join(', ')
      : actualValue;

    if (normalizedActualValue === false || normalizedActualValue === undefined || normalizedActualValue === null || String(normalizedActualValue).trim() !== String(expectedValue).trim()) {
      throw createAcfWriteMismatchError(fieldName, expectedValue, normalizedActualValue);
    }
  }
}

async function writeCoreAcfFields(postId, acfFields) {
  // POST returns 2xx when the field is accepted by WordPress.
  // A subsequent read-back does not reliably echo ACF values in the same
  // request cycle, so we trust the write response rather than re-validating.
  await axios.post(
    `${WP_URL}/wp-json/wp/v2/${WP_RECIPE_REST_BASE}/${postId}`,
    {
      acf: acfFields
    },
    {
      headers: {
        ...getWordPressHeaders(),
        'Content-Type': 'application/json'
      }
    }
  );
}

async function writeCoreAcfFieldsWithRetry(postId, acfFields, maxAttempts = 3) {
  let lastError = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      await writeCoreAcfFields(postId, acfFields);
      return;
    } catch (error) {
      lastError = error;

      const isRetriableAcfError = error.code === 'acf_not_exposed' || error.code === 'acf_write_mismatch';
      if (!isRetriableAcfError || attempt === maxAttempts) {
        throw error;
      }

      await new Promise((resolve) => setTimeout(resolve, 1500 * attempt));
    }
  }

  throw lastError;
}

function getWordPressHeaders(additionalHeaders = {}) {
  if (!WP_AUTH) {
    throw new Error('WordPress credentials are missing. Update backend/.env with WP_URL, WP_USERNAME, and WP_APP_PASSWORD.');
  }

  return {
    ...additionalHeaders,
    Authorization: `Basic ${WP_AUTH}`
  };
}

function cleanupUploadedFile(filePath) {
  if (filePath && fs.existsSync(filePath)) {
    fs.unlinkSync(filePath);
  }
}

async function verifyWordPressAuth() {
  try {
    await axios.get(
      `${WP_URL}/wp-json/wp/v2/users/me?context=edit`,
      {
        headers: getWordPressHeaders()
      }
    );
  } catch (error) {
    if (error.response?.status === 401) {
      throw new Error(
        'WordPress authentication failed. Update backend/.env with a valid application password for this user. If the credentials are already correct, your hosting stack may not be forwarding the Authorization header to WordPress.'
      );
    }

    throw new Error(`WordPress authentication check failed: ${error.response?.data?.message || error.message}`);
  }
}

// Build candidate Wix download URLs because some raw media URLs return 403.
function getWixImageUrls(wixUrl) {
  try {
    // Extract the image ID from wix:image://v1/... format
    // Example: wix:image://v1/ec7cf9_a928e4e740104c8aa44cdf47f4eb2bc8~mv2.jpg/20251001_073144.jpg#originWidth=3024&originHeight=3024
    const match = wixUrl.match(/wix:image:\/\/v1\/([^\/]+)\/([^#]+)/);
    if (match) {
      const imageId = match[1];
      const filename = encodeURI(match[2]);

      return [
        `https://static.wixstatic.com/media/${imageId}/v1/fill/w_1200,h_1200,al_c,q_85,enc_auto/${filename}`,
        `https://static.wixstatic.com/media/${imageId}/v1/fit/w_1200,h_1200,al_c,q_85,enc_auto/${filename}`,
        `https://static.wixstatic.com/media/${imageId}/${filename}`
      ];
    }
    return [];
  } catch (error) {
    console.error('Error converting Wix URL:', error);
    return [];
  }
}

// Helper function to download image from Wix
async function downloadImage(imageUrl) {
  const downloadUrls = getWixImageUrls(imageUrl);
  if (downloadUrls.length === 0) {
    throw new Error('Invalid Wix image URL');
  }

  let lastError = null;

  for (const downloadUrl of downloadUrls) {
    try {
      console.log(`Downloading image from: ${downloadUrl}`);

      const response = await axios({
        method: 'GET',
        url: downloadUrl,
        responseType: 'arraybuffer',
        timeout: 30000,
        headers: {
          'User-Agent': 'Mozilla/5.0'
        }
      });

      return {
        buffer: response.data,
        contentType: response.headers['content-type'] || 'image/jpeg'
      };
    } catch (error) {
      lastError = error;
      console.error(`Error downloading image from ${downloadUrl}:`, error.message);
    }
  }

  throw lastError || new Error('Unable to download Wix image');
}

// Helper function to upload image to WordPress
async function uploadImageToWordPress(imageBuffer, filename, contentType) {
  try {
    const form = new FormData();
    form.append('file', imageBuffer, {
      filename: filename,
      contentType: contentType
    });

    const response = await axios.post(
      `${WP_URL}/wp-json/wp/v2/media`,
      form,
      {
        headers: {
          ...getWordPressHeaders(form.getHeaders())
        },
        maxContentLength: Infinity,
        maxBodyLength: Infinity
      }
    );

    return response.data.id;
  } catch (error) {
    console.error('Error uploading image to WordPress:', error.response?.data || error.message);
    throw error;
  }
}

// Helper function to get recipe type taxonomy ID
async function getRecipeTypeId(recipeType) {
  try {
    // First, try to get existing term
    const response = await axios.get(
      `${WP_URL}/wp-json/wp/v2/recipe_type?search=${encodeURIComponent(recipeType)}`,
      {
        headers: getWordPressHeaders()
      }
    );

    if (response.data && response.data.length > 0) {
      return response.data[0].id;
    }

    // If not found, create new term
    const createResponse = await axios.post(
      `${WP_URL}/wp-json/wp/v2/recipe_type`,
      {
        name: recipeType,
        slug: recipeType.toLowerCase().replace(/\s+/g, '-')
      },
      {
        headers: {
          ...getWordPressHeaders(),
          'Content-Type': 'application/json'
        }
      }
    );

    return createResponse.data.id;
  } catch (error) {
    console.error('Error getting/creating recipe type:', error.response?.data || error.message);
    return null;
  }
}

async function getRecipeCategoryId(categorySlug) {
  try {
    const response = await axios.get(
      `${WP_URL}/wp-json/wp/v2/recipe-category?slug=${encodeURIComponent(categorySlug)}`,
      {
        headers: getWordPressHeaders()
      }
    );

    const matchingTerm = response.data.find((term) => term.slug === categorySlug);
    if (!matchingTerm) {
      throw new Error(`Recipe category term not found for slug: ${categorySlug}`);
    }

    return matchingTerm.id;
  } catch (error) {
    console.error('Error getting recipe category term:', error.response?.data || error.message);
    throw error;
  }
}

function buildAcfWarning(error) {
  if (error.code === 'acf_not_exposed') {
    return 'Recipe was created, but custom fields were not updated because the WordPress recipe endpoint exposes no writable ACF fields. Enable Show in REST API for the recipe field group and its fields in ACF.';
  }

  if (error.response?.status === 404) {
    return 'Recipe was created, but custom fields were not updated because the WordPress site is not exposing a writable ACF REST endpoint for recipes.';
  }

  if (error.response?.status === 401 || error.response?.status === 403) {
    return 'Recipe was created, but ACF fields were not updated because WordPress rejected the ACF request.';
  }

  return `Recipe was created, but ACF fields were not updated: ${error.response?.data?.message || error.message}`;
}

async function updateRecipeAcfFields(postId, acfFields, writableSchema = null) {
  const schema = writableSchema || await getWritableAcfFieldSchema(postId);
  const writableFieldNames = Object.keys(schema || {});
  const writableAcfFields = filterWritableAcfFields(acfFields, writableFieldNames);

  if (Object.keys(writableAcfFields).length === 0) {
    throw createAcfExposureError();
  }

  await writeCoreAcfFields(postId, writableAcfFields);
}

// Helper function to create recipe in WordPress
async function createRecipe(recipeData, category, uploadContext = {}) {
  try {
    const normalizedRecipe = normalizeRecipeData(recipeData);

    if (!normalizedRecipe.title) {
      throw new Error('Missing recipe title. Expected a title column such as "Recipe Name" or "Name of ...".');
    }

    let featuredImageId = null;
    const recipeCategoryId = uploadContext.recipeCategoryId || await getRecipeCategoryId(category.slug);
    const warnings = [];

    // Download and upload image if available
    if (normalizedRecipe.imageUrl) {
      try {
        console.log(`Processing image for: ${normalizedRecipe.title}`);
        const imageData = await downloadImage(normalizedRecipe.imageUrl);
        const filename = `${normalizedRecipe.title.replace(/\s+/g, '_')}.jpg`;
        featuredImageId = await uploadImageToWordPress(imageData.buffer, filename, imageData.contentType);
        console.log(`Image uploaded successfully. Media ID: ${featuredImageId}`);
      } catch (imageError) {
        console.error(`Failed to process image for ${normalizedRecipe.title}:`, imageError.message);
      }
    }

    // Get recipe type taxonomy ID
    let recipeTypeId = null;
    if (normalizedRecipe.recipeType) {
      recipeTypeId = await getRecipeTypeId(normalizedRecipe.recipeType);
    }

    // Prepare the post data
    const postData = {
      title: normalizedRecipe.title,
      content: normalizedRecipe.postContent,
      status: 'publish',
      featured_media: featuredImageId,
      recipe_type: recipeTypeId ? [recipeTypeId] : [],
      'recipe-category': [recipeCategoryId]
    };

    // Create the post
    const postResponse = await axios.post(
      `${WP_URL}/wp-json/wp/v2/${WP_RECIPE_REST_BASE}`,
      postData,
      {
        headers: {
          ...getWordPressHeaders(),
          'Content-Type': 'application/json'
        }
      }
    );

    const postId = postResponse.data.id;
    console.log(`Recipe created: ${normalizedRecipe.title} (ID: ${postId})`);

    // Update ACF fields
    const acfFields = buildAcfFieldsFromResolver(normalizedRecipe, uploadContext.acfResolver);

    if (Object.keys(acfFields).length > 0) {
      try {
        await updateRecipeAcfFields(postId, acfFields, uploadContext.acfResolver?.writableSchema || null);
      } catch (acfError) {
        const warning = buildAcfWarning(acfError);
        warnings.push(warning);
        console.warn(`ACF update skipped for ${normalizedRecipe.title}:`, acfError.response?.data || acfError.message);
      }
    }

    return {
      success: true,
      id: postId,
      title: normalizedRecipe.title,
      warnings
    };
  } catch (error) {
    const title = getRecipeDisplayTitle(recipeData);
    console.error(`Error creating recipe ${title}:`, error.response?.data || error.message);
    return {
      success: false,
      title,
      error: error.response?.data?.message || error.message
    };
  }
}

const uploadJobs = new Map();
const categoryAcfResolverCache = new Map();
const MAX_STORED_UPLOAD_JOBS = 30;

function createCsvParser() {
  const headerUsage = new Map();

  return csv({
    mapHeaders: ({ header, index }) => {
      const normalizedHeader = normalizeFieldName(header || `Column ${index + 1}`);
      const cacheKey = normalizedHeader.toLowerCase();
      const seenCount = headerUsage.get(cacheKey) || 0;
      headerUsage.set(cacheKey, seenCount + 1);

      if (seenCount === 0) {
        return normalizedHeader;
      }

      return `${normalizedHeader}_${seenCount + 1}`;
    }
  });
}

async function parseCsvFile(filePath) {
  const recipes = [];
  let headers = [];

  await new Promise((resolve, reject) => {
    fs.createReadStream(filePath)
      .pipe(createCsvParser())
      .on('headers', (detectedHeaders) => {
        headers = detectedHeaders;
      })
      .on('data', (data) => recipes.push(data))
      .on('end', resolve)
      .on('error', reject);
  });

  return { recipes, headers };
}

function createUploadJob(selectedCategory, fileName, totalRows) {
  const id = `job_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const nowIso = new Date().toISOString();
  const job = {
    id,
    category: selectedCategory.slug,
    categoryLabel: selectedCategory.label,
    fileName,
    status: 'queued',
    message: 'Queued for processing',
    total: totalRows,
    processed: 0,
    successful: 0,
    failed: 0,
    progressPercent: 0,
    currentTitle: '',
    startedAt: null,
    createdAt: nowIso,
    updatedAt: nowIso,
    completedAt: null,
    acfResolver: null,
    events: [],
    results: []
  };

  uploadJobs.set(id, job);

  if (uploadJobs.size > MAX_STORED_UPLOAD_JOBS) {
    const oldestJobId = uploadJobs.keys().next().value;
    uploadJobs.delete(oldestJobId);
  }

  return job;
}

function appendUploadEvent(job, message) {
  job.events.unshift({
    time: new Date().toISOString(),
    message
  });

  if (job.events.length > 25) {
    job.events = job.events.slice(0, 25);
  }

  job.updatedAt = new Date().toISOString();
}

function updateJobProgress(job) {
  if (job.total > 0) {
    job.progressPercent = Math.round((job.processed / job.total) * 100);
  } else {
    job.progressPercent = 0;
  }
  job.updatedAt = new Date().toISOString();
}

function getJobResponse(job) {
  return {
    id: job.id,
    status: job.status,
    message: job.message,
    category: job.category,
    categoryLabel: job.categoryLabel,
    fileName: job.fileName,
    total: job.total,
    processed: job.processed,
    successful: job.successful,
    failed: job.failed,
    progressPercent: job.progressPercent,
    currentTitle: job.currentTitle,
    startedAt: job.startedAt,
    createdAt: job.createdAt,
    updatedAt: job.updatedAt,
    completedAt: job.completedAt,
    acfResolver: job.acfResolver,
    events: job.events,
    results: job.results
  };
}

async function createProbePost(category, recipeCategoryId) {
  const probeTitle = `ACF Probe ${category.slug} ${Date.now()}`;
  const response = await axios.post(
    `${WP_URL}/wp-json/wp/v2/${WP_RECIPE_REST_BASE}`,
    {
      title: probeTitle,
      content: 'Temporary post used to detect writable ACF fields for automated uploads.',
      status: 'draft',
      'recipe-category': [recipeCategoryId]
    },
    {
      headers: {
        ...getWordPressHeaders(),
        'Content-Type': 'application/json'
      }
    }
  );

  return response.data.id;
}

async function deleteProbePost(postId) {
  try {
    await axios.delete(
      `${WP_URL}/wp-json/wp/v2/${WP_RECIPE_REST_BASE}/${postId}?force=true`,
      {
        headers: getWordPressHeaders()
      }
    );
  } catch (error) {
    console.warn(`Unable to delete probe post ${postId}:`, error.response?.data || error.message);
  }
}

async function resolveCategoryAcfResolver(category, sampleRecipe, recipeCategoryId) {
  if (categoryAcfResolverCache.has(category.slug)) {
    return categoryAcfResolverCache.get(category.slug);
  }

  let probePostId = null;

  try {
    probePostId = await createProbePost(category, recipeCategoryId);
    const writableSchema = await getWritableAcfFieldSchema(probePostId);

    if (!writableSchema || Object.keys(writableSchema).length === 0) {
      throw createAcfExposureError();
    }

    const normalizedSampleRecipe = normalizeRecipeData(sampleRecipe || {});
    const inferred = inferDynamicAcfMapping(category, normalizedSampleRecipe, writableSchema);

    const resolver = {
      ...inferred,
      writableSchema
    };

    categoryAcfResolverCache.set(category.slug, resolver);
    return resolver;
  } finally {
    if (probePostId) {
      await deleteProbePost(probePostId);
    }
  }
}

async function runUploadJob(job, recipes, selectedCategory) {
  job.status = 'running';
  job.message = 'Processing recipes';
  job.startedAt = new Date().toISOString();
  job.updatedAt = job.startedAt;
  appendUploadEvent(job, `Started processing ${recipes.length} rows.`);

  try {
    const recipeCategoryId = await getRecipeCategoryId(selectedCategory.slug);
    const sampleRecipe = recipes.find((recipe) => {
      const normalized = normalizeRecipeData(recipe);
      return normalized.title || normalized.recipeType || normalized.directions;
    }) || recipes[0] || {};

    try {
      const acfResolver = await resolveCategoryAcfResolver(selectedCategory, sampleRecipe, recipeCategoryId);
      job.acfResolver = {
        directionField: acfResolver.directionField,
        typeField: acfResolver.typeField,
        topDirectionCandidates: acfResolver.debug?.topDirectionCandidates || [],
        topTypeCandidates: acfResolver.debug?.topTypeCandidates || []
      };

      appendUploadEvent(
        job,
        `Resolved dynamic ACF mapping: direction=${acfResolver.directionField || 'none'}, type=${acfResolver.typeField || 'none'}.`
      );
    } catch (acfResolveError) {
      const warningMessage = buildAcfWarning(acfResolveError);
      appendUploadEvent(job, `ACF auto-detection warning: ${warningMessage}`);
      job.acfResolver = {
        directionField: null,
        typeField: null,
        topDirectionCandidates: [],
        topTypeCandidates: []
      };
    }

    for (let index = 0; index < recipes.length; index += 1) {
      const recipeData = recipes[index];
      const title = getRecipeDisplayTitle(recipeData, `Recipe ${index + 1}`);
      job.currentTitle = title;
      job.message = `Processing ${index + 1}/${recipes.length}: ${title}`;

      const result = await createRecipe(recipeData, selectedCategory, {
        recipeCategoryId,
        acfResolver: categoryAcfResolverCache.get(selectedCategory.slug) || null
      });

      job.results.push(result);
      job.processed += 1;

      if (result.success) {
        job.successful += 1;
      } else {
        job.failed += 1;
      }

      updateJobProgress(job);

      if (result.success && result.warnings && result.warnings.length > 0) {
        appendUploadEvent(job, `Uploaded ${title} with warning.`);
      } else if (!result.success) {
        appendUploadEvent(job, `Failed ${title}: ${result.error}`);
      }

      await new Promise((resolve) => setTimeout(resolve, 300));
    }

    job.status = 'completed';
    job.currentTitle = '';
    job.completedAt = new Date().toISOString();
    job.message = `Upload completed: ${job.successful} successful, ${job.failed} failed.`;
    updateJobProgress(job);
    appendUploadEvent(job, job.message);
  } catch (error) {
    job.status = 'failed';
    job.completedAt = new Date().toISOString();
    job.message = error.message || 'Upload failed unexpectedly.';
    job.currentTitle = '';
    updateJobProgress(job);
    appendUploadEvent(job, `Upload failed: ${job.message}`);
  }
}

// Analyze CSV and return row count/headers before upload
app.post('/api/csv-preview', upload.single('csvFile'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'CSV file is required' });
    }

    const { recipes, headers } = await parseCsvFile(req.file.path);

    res.json({
      success: true,
      rowCount: recipes.length,
      headers
    });
  } catch (error) {
    console.error('Error previewing CSV:', error);
    res.status(500).json({
      error: 'Error previewing CSV',
      message: error.message
    });
  } finally {
    cleanupUploadedFile(req.file?.path);
  }
});

// Start upload job (asynchronous)
app.post('/api/upload-recipes/start', upload.single('csvFile'), async (req, res) => {
  try {
    const { category } = req.body;

    if (!category) {
      return res.status(400).json({ error: 'Category is required' });
    }

    if (!req.file) {
      return res.status(400).json({ error: 'CSV file is required' });
    }

    const selectedCategory = RECIPE_CATEGORY_BY_SLUG.get(category)
      || RECIPE_CATEGORY_BY_LABEL.get(String(category).toLowerCase());

    if (!selectedCategory) {
      return res.status(400).json({
        error: 'Invalid category selected',
        allowedCategories: RECIPE_CATEGORY_OPTIONS.map((option) => option.slug)
      });
    }

    await verifyWordPressAuth();

    const { recipes, headers } = await parseCsvFile(req.file.path);

    if (recipes.length === 0) {
      cleanupUploadedFile(req.file.path);
      return res.status(400).json({
        error: 'CSV file has no rows to upload.'
      });
    }

    const job = createUploadJob(selectedCategory, req.file.originalname || path.basename(req.file.path), recipes.length);
    appendUploadEvent(job, `Detected ${recipes.length} rows from CSV.`);

    res.status(202).json({
      success: true,
      message: 'Upload job started',
      jobId: job.id,
      total: recipes.length,
      headers
    });

    runUploadJob(job, recipes, selectedCategory)
      .catch((error) => {
        console.error('Unhandled upload job error:', error);
      })
      .finally(() => {
        cleanupUploadedFile(req.file.path);
      });

  } catch (error) {
    console.error('Error processing upload:', error);
    cleanupUploadedFile(req.file?.path);
    res.status(500).json({
      error: 'Error processing upload',
      message: error.message
    });
  }
});

// Poll upload job status
app.get('/api/upload-recipes/status/:jobId', (req, res) => {
  const { jobId } = req.params;
  const job = uploadJobs.get(jobId);

  if (!job) {
    return res.status(404).json({
      error: 'Upload job not found'
    });
  }

  res.json({
    success: true,
    job: getJobResponse(job)
  });
});

// Backward-compatible synchronous endpoint
app.post('/api/upload-recipes', upload.single('csvFile'), async (req, res) => {
  try {
    const { category } = req.body;

    if (!category) {
      return res.status(400).json({ error: 'Category is required' });
    }

    if (!req.file) {
      return res.status(400).json({ error: 'CSV file is required' });
    }

    const selectedCategory = RECIPE_CATEGORY_BY_SLUG.get(category)
      || RECIPE_CATEGORY_BY_LABEL.get(String(category).toLowerCase());

    if (!selectedCategory) {
      return res.status(400).json({
        error: 'Invalid category selected',
        allowedCategories: RECIPE_CATEGORY_OPTIONS.map((option) => option.slug)
      });
    }

    await verifyWordPressAuth();
    const { recipes } = await parseCsvFile(req.file.path);

    if (recipes.length === 0) {
      return res.status(400).json({
        error: 'CSV file has no rows to upload.'
      });
    }

    const job = createUploadJob(selectedCategory, req.file.originalname || path.basename(req.file.path), recipes.length);
    appendUploadEvent(job, 'Running in synchronous mode for backward compatibility.');
    await runUploadJob(job, recipes, selectedCategory);

    const responsePayload = getJobResponse(job);
    return res.json({
      success: responsePayload.status === 'completed',
      message: responsePayload.message,
      total: responsePayload.total,
      successful: responsePayload.successful,
      failed: responsePayload.failed,
      results: responsePayload.results,
      job: responsePayload
    });
  } catch (error) {
    console.error('Error processing synchronous upload:', error);
    return res.status(500).json({
      error: 'Error processing upload',
      message: error.message
    });
  } finally {
    cleanupUploadedFile(req.file?.path);
  }
});

// Test endpoint
app.get('/api/test', (req, res) => {
  res.json({ message: 'Server is running!' });
});

// Get available categories
app.get('/api/categories', (req, res) => {
  res.json(RECIPE_CATEGORY_OPTIONS);
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
