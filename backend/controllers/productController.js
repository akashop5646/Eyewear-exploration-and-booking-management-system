const asyncHandler = require('express-async-handler');
const Product = require('../models/Product');

// @desc    Fetch all products with filters + pagination
// @route   GET /api/products
// @access  Public
const getProducts = asyncHandler(async (req, res) => {
  const {
    category, gender, brand, isPowerSupported,
    minPrice, maxPrice, search,
  } = req.query;

  let query = {};

  if (category) {
    const categories = category.split(',');
    query.category = { $in: categories };
  }

  // Gender filter: Men → Men+Unisex, Women → Women+Unisex, else exact
  if (gender) {
    if (gender === 'Men') query.gender = { $in: ['Men', 'Unisex'] };
    else if (gender === 'Women') query.gender = { $in: ['Women', 'Unisex'] };
    else query.gender = gender;
  }

  if (brand) {
    query.brand = brand;
  }

  if (isPowerSupported === 'true') {
    query.isPowerSupported = true;
  }

  if (minPrice || maxPrice) {
    query.price = {};
    if (minPrice) query.price.$gte = Number(minPrice);
    if (maxPrice) query.price.$lte = Number(maxPrice);
  }

  if (search) {
    query.name = { $regex: search, $options: 'i' };
  }

  const products = await Product.find(query).populate('brand', 'name logo');
  const shuffledProducts = shuffleArray([...products]);
  const totalCount = shuffledProducts.length;

  res.json({
    products: shuffledProducts,
    page: 1,
    pages: 1,
    total: totalCount,
  });
});

const getShowcaseSectionConfig = (section) => {
  const availableQuery = {
    $or: [{ inStock: true }, { inStock: { $exists: false } }],
  };

  switch (section) {
    case 'bestSellers':
      return { query: availableQuery };
    case 'menEyewear':
      return { query: { ...availableQuery, gender: { $in: ['Men', 'Unisex'] } } };
    case 'womenEyewear':
      return { query: { ...availableQuery, gender: { $in: ['Women', 'Unisex'] } } };
    case 'eyeglasses':
      return { query: { ...availableQuery, category: 'Eyeglasses' } };
    case 'sunglasses':
      return { query: { ...availableQuery, category: 'Sunglasses' } };
    default:
      return null;
  }
};

const shuffleArray = (array) => {
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
  return array;
};

const buildBrandLookupPipeline = () => ([
  {
    $lookup: {
      from: 'brands',
      let: { brandId: '$brand' },
      pipeline: [
        { $match: { $expr: { $eq: ['$_id', '$$brandId'] } } },
        { $project: { name: 1, logo: 1 } },
      ],
      as: 'brandPopulated',
    },
  },
  {
    $set: {
      brand: {
        $ifNull: [{ $arrayElemAt: ['$brandPopulated', 0] }, null],
      },
    },
  },
  { $project: { brandPopulated: 0 } },
]);

const fetchRandomizedProducts = async (matchQuery, size) => {
  if (!size || size <= 0) return [];

  return Product.aggregate([
    { $match: matchQuery },
    { $sample: { size } },
    ...buildBrandLookupPipeline(),
  ]);
};

const fetchBestSellersSection = async (pageNum, pageSize) => {
  const cfg = getShowcaseSectionConfig('bestSellers');
  const availableQuery = cfg.query;

  const highDemandProducts = await Product.find({
    ...availableQuery,
    isHighDemand: true,
  }).populate('brand', 'name logo');

  const highDemandCount = highDemandProducts.length;

  if (highDemandCount === 0) {
    const fallbackProducts = await fetchRandomizedProducts(availableQuery, 8);
    const pages = pageSize > 0 ? Math.ceil(fallbackProducts.length / pageSize) : 1;

    const products = pageSize > 0
      ? fallbackProducts.slice((pageNum - 1) * pageSize, pageNum * pageSize)
      : fallbackProducts;

    return { products, page: pageNum, pages, total: fallbackProducts.length };
  }

  const randomCount = Math.floor(highDemandCount / 2);

  const randomNormalProducts = await fetchRandomizedProducts({
    ...availableQuery,
    isHighDemand: { $ne: true },
  }, randomCount);

  const merged = [...highDemandProducts, ...randomNormalProducts];
  const shuffled = shuffleArray(merged);

  const pages = pageSize > 0 ? Math.ceil(shuffled.length / pageSize) : 1;
  const products = pageSize > 0
    ? shuffled.slice((pageNum - 1) * pageSize, pageNum * pageSize)
    : shuffled;

  return { products, page: pageNum, pages, total: shuffled.length };
};

const fetchShowcaseSection = async (section, pageNum, pageSize) => {
  if (section === 'bestSellers') {
    return fetchBestSellersSection(pageNum, pageSize);
  }

  const cfg = getShowcaseSectionConfig(section);
  if (!cfg) {
    return { products: [], page: pageNum, pages: 0, total: 0 };
  }

  const totalCount = await Product.countDocuments(cfg.query);
  const pages = pageSize > 0 ? Math.ceil(totalCount / pageSize) : 1;

  const sampleSize = pageSize > 0 ? pageSize : totalCount;
  const products = await fetchRandomizedProducts(cfg.query, sampleSize);

  return { products, page: pageNum, pages, total: totalCount };
};

// @desc    Fetch a single showcase section with pagination
// @route   GET /api/products/showcase/section?section=eyeglasses&page=1&limit=5
// @access  Public
const getShowcaseSection = asyncHandler(async (req, res) => {
  const { section } = req.query;
  const pageNum = parseInt(req.query.page) || 1;
  const pageSize = parseInt(req.query.limit) || 5;

  const cfg = getShowcaseSectionConfig(section);
  if (!cfg) {
    res.status(400);
    throw new Error('Invalid showcase section');
  }

  const payload = await fetchShowcaseSection(section, pageNum, pageSize);
  res.json(payload);
});

// @desc    Fetch showcase sections for the Home page (initial page only)
// @route   GET /api/products/showcase
// @access  Public
const getShowcase = asyncHandler(async (req, res) => {
  const pageSize = parseInt(req.query.limit) || 5;
  const pageNum = 1;

  const [bestSellers, menEyewear, womenEyewear, eyeglasses, sunglasses, brands] =
    await Promise.all([
      fetchShowcaseSection('bestSellers', pageNum, pageSize),
      fetchShowcaseSection('menEyewear', pageNum, pageSize),
      fetchShowcaseSection('womenEyewear', pageNum, pageSize),
      fetchShowcaseSection('eyeglasses', pageNum, pageSize),
      fetchShowcaseSection('sunglasses', pageNum, pageSize),
      // Brands with product count
      Product.aggregate([
        { $group: { _id: '$brand', count: { $sum: 1 } } },
        { $match: { _id: { $ne: null } } },
        { $sort: { count: -1 } },
        { $limit: 12 },
        {
          $lookup: {
            from: 'brands',
            localField: '_id',
            foreignField: '_id',
            as: 'brandInfo',
          },
        },
        { $unwind: '$brandInfo' },
        {
          $project: {
            _id: '$brandInfo._id',
            name: '$brandInfo.name',
            productCount: '$count',
          },
        },
      ]),
    ]);

  res.json({
    pageSize,
    bestSellers: bestSellers.products,
    menEyewear: menEyewear.products,
    womenEyewear: womenEyewear.products,
    eyeglasses: eyeglasses.products,
    sunglasses: sunglasses.products,
    brands,
    meta: {
      bestSellers: { page: bestSellers.page, pages: bestSellers.pages, total: bestSellers.total },
      menEyewear: { page: menEyewear.page, pages: menEyewear.pages, total: menEyewear.total },
      womenEyewear: { page: womenEyewear.page, pages: womenEyewear.pages, total: womenEyewear.total },
      eyeglasses: { page: eyeglasses.page, pages: eyeglasses.pages, total: eyeglasses.total },
      sunglasses: { page: sunglasses.page, pages: sunglasses.pages, total: sunglasses.total },
    },
  });
});

// @desc    Fetch single product
// @route   GET /api/products/:id
// @access  Public
const getProductById = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id).populate('brand', 'name logo');

  if (product) {
    res.json(product);
  } else {
    res.status(404);
    throw new Error('Product not found');
  }
});

// @desc    Fetch related products (same category or brand)
// @route   GET /api/products/:id/related
// @access  Public
const getRelatedProducts = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id);

  if (!product) {
    res.status(404);
    throw new Error('Product not found');
  }

  const relatedProducts = await Product.find({
    _id: { $ne: product._id },
    $or: [
      { category: product.category },
      { brand: product.brand },
    ],
  })
    .populate('brand', 'name logo')
    .limit(8);

  res.json(relatedProducts);
});

module.exports = { getProducts, getShowcase, getShowcaseSection, getProductById, getRelatedProducts };
