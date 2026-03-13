const fs = require('fs');
const path = require('path');
const axios = require('axios');
const csv = require('csv-parser');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const WP_URL = String(process.env.WP_URL || '').replace(/\/$/, '');
const WP_USERNAME = String(process.env.WP_USERNAME || '').trim();
const WP_APP_PASSWORD = String(process.env.WP_APP_PASSWORD || '').replace(/\s+/g, '');
const WP_REST_BASE = 'recipe';

function getAuthHeaders(extra = {}) {
  if (!WP_URL || !WP_USERNAME || !WP_APP_PASSWORD) {
    throw new Error('Missing WP_URL, WP_USERNAME, or WP_APP_PASSWORD in backend/.env');
  }

  const token = Buffer.from(`${WP_USERNAME}:${WP_APP_PASSWORD}`).toString('base64');
  return {
    ...extra,
    Authorization: `Basic ${token}`
  };
}

function asTrimmed(value) {
  return value == null ? '' : String(value).trim();
}

function decodeCommonHtmlEntities(value) {
  return asTrimmed(value)
    .replace(/&#0*38;|&#x0*26;|&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#0*39;|&#x0*27;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>');
}

function normalizeTitle(title) {
  return decodeCommonHtmlEntities(title).toLowerCase();
}

function findValueByHeaderRegex(row, patterns) {
  const entries = Object.entries(row || {});

  for (const [key, value] of entries) {
    const normalizedKey = String(key || '').replace(/^\uFEFF/, '').trim();
    if (patterns.some((pattern) => pattern.test(normalizedKey))) {
      return asTrimmed(value);
    }
  }

  return '';
}

async function readCsvMap(csvFilePath) {
  const map = new Map();

  await new Promise((resolve, reject) => {
    fs.createReadStream(csvFilePath)
      .pipe(csv())
      .on('data', (row) => {
        const title = findValueByHeaderRegex(row, [/^recipe name$/i, /^name of recipe$/i, /^name$/i]);
        if (!title) {
          return;
        }

        const proteinType = findValueByHeaderRegex(row, [/^type of lunch dinner protein$/i, /^type of protein/i, /^type$/i]);
        const direction = findValueByHeaderRegex(row, [/^recipe directions$/i, /^directions$/i, /^instructions$/i]);

        map.set(normalizeTitle(title), {
          title,
          proteinType,
          direction
        });
      })
      .on('end', resolve)
      .on('error', reject);
  });

  return map;
}

async function getCategoryId() {
  const response = await axios.get(`${WP_URL}/wp-json/wp/v2/recipe-category`, {
    headers: getAuthHeaders(),
    params: { slug: 'lunch-dinner-proteins' }
  });

  const term = Array.isArray(response.data)
    ? response.data.find((x) => x.slug === 'lunch-dinner-proteins')
    : null;

  if (!term) {
    throw new Error('Could not find recipe-category term lunch-dinner-proteins');
  }

  return term.id;
}

async function getAllPosts(categoryId) {
  const posts = [];
  let page = 1;

  while (true) {
    let response;
    try {
      response = await axios.get(`${WP_URL}/wp-json/wp/v2/${WP_REST_BASE}`, {
        headers: getAuthHeaders(),
        params: {
          'recipe-category': categoryId,
          per_page: 100,
          page,
          _fields: 'id,title,acf'
        }
      });
    } catch (error) {
      const isPageOutOfRange = error.response?.status === 400
        && error.response?.data?.code === 'rest_post_invalid_page_number';

      if (isPageOutOfRange) {
        break;
      }

      throw error;
    }

    if (!Array.isArray(response.data) || response.data.length === 0) {
      break;
    }

    posts.push(...response.data);

    if (response.data.length < 100) {
      break;
    }

    page += 1;
  }

  return posts;
}

async function updatePostAcf(postId, fields) {
  await axios.post(
    `${WP_URL}/wp-json/wp/v2/${WP_REST_BASE}/${postId}`,
    { acf: fields },
    {
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      timeout: 45000
    }
  );
}

async function main() {
  const csvFilePath = process.argv[2] || 'C:/Users/sunny/Downloads/LUNCH+&+DINNER+PROTEIN+RECIPES.csv';
  const csvMap = await readCsvMap(csvFilePath);
  const categoryId = await getCategoryId();
  const posts = await getAllPosts(categoryId);

  let updated = 0;
  let skippedNoMatch = 0;
  let skippedNoFields = 0;
  let failed = 0;

  for (const post of posts) {
    const title = asTrimmed(post?.title?.rendered);
    const key = normalizeTitle(title);
    const source = csvMap.get(key);

    if (!source) {
      skippedNoMatch += 1;
      continue;
    }

    const fields = {};
    if (source.proteinType) {
      fields.protein_type_lunch = source.proteinType;
    }
    if (source.direction) {
      fields.recipe_direction_lunch = source.direction;
    }

    if (Object.keys(fields).length === 0) {
      skippedNoFields += 1;
      continue;
    }

    try {
      await updatePostAcf(post.id, fields);
      updated += 1;
    } catch (error) {
      failed += 1;
      const reason = error.response?.data?.message || error.message;
      console.error(`update_failed id=${post.id} title=${title} reason=${reason}`);
    }
  }

  console.log(
    JSON.stringify(
      {
        totalPosts: posts.length,
        updated,
        skippedNoMatch,
        skippedNoFields,
        failed
      },
      null,
      2
    )
  );
}

main().catch((error) => {
  console.error(error.response?.data || error.message);
  process.exit(1);
});
