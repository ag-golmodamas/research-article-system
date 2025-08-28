const { faker } = require('@faker-js/faker'); // Updated import
const bcrypt = require('bcrypt');
const mongoose = require('mongoose');
const { hsetAsync } = require('../config/redis');
const User = require('../models/User');
const Paper = require('../models/Paper');
const Citation = require('../models/Citation');
require('dotenv').config();

const REAL_KEYWORDS = [
  "machine learning", "deep learning", "artificial intelligence", 
  "data science", "quantum computing", "blockchain", "cybersecurity",
  "computer vision", "natural language processing", "robotics",
  "climate modeling", "bioinformatics", "neural networks",
  "algorithm optimization", "big data", "IoT", "5G networks"
];

const REAL_TITLE_WORDS = {
  nouns: ["model", "framework", "system", "algorithm", "analysis", "approach"],
  verbs: ["using", "for", "in", "with", "based on"],
  fields: [
    "Machine Learning", "Deep Learning", "AI", "Quantum Computing",
    "Climate Science", "Healthcare", "Finance", "Autonomous Vehicles"
  ],
  adjectives: [
    "novel", "scalable", "robust", "adaptive", "efficient", "secure"
  ]
};

// Connect to MongoDB (removed deprecated options)
mongoose.connect(process.env.MONGO_URI);

const generateUsers = async (count) => {
  const users = [];
  const usernames = new Set();

  for (let i = 0; i < count; i++) {
    let username;
    do {
      username = faker.internet.userName().toLowerCase().replace(/[^a-z0-9_]/g, '_').slice(0, 20);
      if (username.length < 3) {
        username += '_user';
      }
    } while (usernames.has(username));
    
    usernames.add(username);

    const password = await bcrypt.hash(faker.internet.password({ length: 8 }), 10);
    
    users.push({
      username,
      name: faker.person.fullName(), // Updated from faker.name.findName()
      email: faker.internet.email(),
      password,
      department: faker.commerce.department(),
    });
  }

  return users;
};

const generateRealTitle = () => {
  const { nouns, verbs, fields, adjectives } = REAL_TITLE_WORDS;
  const template = faker.helpers.arrayElement([
    `${faker.helpers.arrayElement(adjectives)} ${faker.helpers.arrayElement(nouns)} ${faker.helpers.arrayElement(verbs)} ${faker.helpers.arrayElement(fields)}`,
    `${faker.helpers.arrayElement(adjectives)} ${faker.helpers.arrayElement(nouns)} in ${faker.helpers.arrayElement(fields)}`,
    `${faker.helpers.arrayElement(fields)}: ${faker.helpers.arrayElement(adjectives)} ${faker.helpers.arrayElement(nouns)}`
  ]);
  return template;
};

const generatePapers = async (count, userIds) => {
  const papers = [];
  for (let i = 0; i < count; i++) {
    // Generate 1-5 random authors
    const authors = Array.from({ length: faker.number.int({ min: 1, max: 5 }) }, 
      () => faker.person.fullName()); // Updated from faker.name.fullName()

    // Generate 1-5 keywords from REAL_KEYWORDS
    const keywords = faker.helpers.arrayElements(
      REAL_KEYWORDS, 
      faker.number.int({ min: 1, max: 5 })
    );

    papers.push({
      title: generateRealTitle(),
      authors,
      abstract: faker.lorem.paragraph(),
      publication_date: faker.date.between({ from: '2015-06-05', to: '2025-06-05' }),
      journal_conference: faker.company.name() + " Journal",
      keywords,
      uploaded_by: userIds[faker.number.int({ min: 0, max: userIds.length - 1 })],
      views: 0,
    });
  }
  return papers;
};

const generateCitations = async (papers) => {
  const citations = [];
  const paperIds = papers.map(p => p._id);
  
  for (const paper of papers) {
    const citationCount = faker.number.int({ min: 0, max: 5 });
    const citedPapers = new Set();
    
    for (let i = 0; i < citationCount; i++) {
      let citedId;
      do {
        citedId = paperIds[faker.number.int({ min: 0, max: paperIds.length - 1 })];
      } while (citedId.equals(paper._id) || citedPapers.has(citedId.toString()));
      
      citedPapers.add(citedId.toString());
      citations.push({
        paper_id: paper._id,
        cited_paper_id: citedId,
      });
    }
  }
  
  return citations;
};

const seedDatabase = async () => {
  try {
    // Clear existing data
    await mongoose.connection.dropDatabase();
    console.log('Database cleared');
    
    // Generate and insert users
    const userCount = 100;
    const userDocs = await generateUsers(userCount);
    const users = await User.insertMany(userDocs);
    console.log(`${users.length} users inserted`);
    
    // Add usernames to Redis
    for (const user of users) {
      await hsetAsync('usernames', user.username, '1');
    }
    console.log('Usernames added to Redis');
    
    // Generate and insert papers
    const paperCount = 1000;
    const userIds = users.map(u => u._id);
    const paperDocs = await generatePapers(paperCount, userIds);
    const papers = await Paper.insertMany(paperDocs);
    console.log(`${papers.length} papers inserted`);
    
    // Generate and insert citations
    const citationDocs = await generateCitations(papers);
    const citations = await Citation.insertMany(citationDocs);
    console.log(`${citations.length} citations inserted`);
    
    process.exit(0);
  } catch (error) {
    console.error('Error seeding database:', error);
    process.exit(1);
  }
};

seedDatabase();