const Paper = require('../models/Paper');
const User = require('../models/User');
const Citation = require('../models/Citation');
const { 
  getAsync, 
  setexAsync, 
  incrAsync, 
  keysAsync, 
  setAsync 
} = require('../config/redis');

exports.uploadPaper = async (req, res) => {
  try {
    const userId = req.headers['x-user-id'];
    if (!userId) {
      return res.status(401).json({ message: 'User ID is required' });
    }

    const user = await User.findById(userId);
    if (!user) {
      return res.status(401).json({ message: 'Invalid user ID' });
    }

    const { 
      title, 
      authors, 
      abstract, 
      publication_date, 
      journal_conference, 
      keywords, 
      citations = [] 
    } = req.body;

    // Validate input
    if (!title || !authors || !abstract || !publication_date || !keywords) {
      return res.status(400).json({ message: 'Required fields are missing' });
    }

    // Validate citations
    if (citations.length > 0) {
      const validPapers = await Paper.countDocuments({ 
        _id: { $in: citations } 
      });
      if (validPapers !== citations.length) {
        return res.status(404).json({ message: 'One or more citation IDs are invalid' });
      }
    }

    // Create new paper
    const paper = new Paper({
      title,
      authors,
      abstract,
      publication_date: new Date(publication_date),
      journal_conference,
      keywords,
      uploaded_by: userId,
    });

    await paper.save();

    // Add citations
    if (citations.length > 0) {
      const citationDocs = citations.map(citedId => ({
        paper_id: paper._id,
        cited_paper_id: citedId,
      }));
      await Citation.insertMany(citationDocs);
    }

    res.status(201).json({ 
      message: 'Paper uploaded successfully', 
      paper_id: paper._id 
    });
  } catch (error) {
    if (error.name === 'ValidationError') {
      return res.status(400).json({ message: error.message });
    }
    res.status(500).json({ message: 'Server error' });
  }
};

exports.searchPapers = async (req, res) => {
  try {
    const { search = '', sort_by = 'relevance', order = 'desc' } = req.query;

    // Validate sort_by and order
    if (!['relevance', 'publication_date'].includes(sort_by)) {
      return res.status(400).json({ message: 'Invalid sort_by parameter' });
    }
    if (!['asc', 'desc'].includes(order)) {
      return res.status(400).json({ message: 'Invalid order parameter' });
    }

    // Check Redis cache
    const cacheKey = `search:${search}:${sort_by}:${order}`;
    const cachedResults = await getAsync(cacheKey);

    if (cachedResults) {
      return res.status(200).json({ 
        papers: JSON.parse(cachedResults) 
      });
    }

    // Build query
    let query = {};
    if (search) {
      query = { $text: { $search: search } };
    }

    // Build sort
    let sort = {};
    if (sort_by === 'relevance' && search) {
      sort = { score: { $meta: 'textScore' } };
    } else {
      sort = { publication_date: order === 'asc' ? 1 : -1 };
    }

    // Execute query
    let papers;
    if (sort_by === 'relevance' && search) {
      papers = await Paper.find(query, { score: { $meta: 'textScore' } })
        .sort(sort)
        .select('title authors publication_date journal_conference keywords');
    } else {
      papers = await Paper.find(query)
        .sort(sort)
        .select('title authors publication_date journal_conference keywords');
    }

    // Cache results
    if (papers.length > 0) {
      await setexAsync(cacheKey, 300, JSON.stringify(papers));
    }

    res.status(200).json({ papers });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

exports.getPaperDetails = async (req, res) => {
  try {
    const { paper_id } = req.params;

    // Increment view count in Redis
    const viewKey = `paper_views:${paper_id}`;
    await incrAsync(viewKey);

    // Get paper details
    const paper = await Paper.findById(paper_id)
      .select('-__v -uploaded_by')
      .lean();

    if (!paper) {
      return res.status(404).json({ message: 'Paper not found' });
    }

    // Get citation count
    const citationCount = await Citation.countDocuments({ 
      cited_paper_id: paper_id 
    });

    // Get view count from Redis
    const views = await getAsync(viewKey) || 0;

    res.status(200).json({
      ...paper,
      citation_count: citationCount,
      views: parseInt(views, 10) + paper.views,
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};