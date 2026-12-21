export interface CoreSectionSeed {
  name: string;
  slug: string;
  description: string;
  icon: string;
  sortOrder: number;
}

export const CORE_SECTIONS: CoreSectionSeed[] = [
  {
    name: 'DSA',
    slug: 'dsa',
    description: 'Data Structures, Algorithms, Complexity & Problem Patterns',
    icon: 'brain',
    sortOrder: 1,
  },
  {
    name: 'SQL',
    slug: 'sql',
    description: 'Queries, Joins, Window Functions, Indexing & Normalization',
    icon: 'database',
    sortOrder: 2,
  },
  {
    name: 'Operating Systems',
    slug: 'operating-systems',
    description: 'Processes, Threads, Concurrency, Memory & Deadlocks',
    icon: 'cpu',
    sortOrder: 3,
  },
  {
    name: 'Computer Networks',
    slug: 'computer-networks',
    description: 'OSI & TCP/IP, HTTP/HTTPS, DNS, Routing & Network Security',
    icon: 'network',
    sortOrder: 4,
  },
  {
    name: 'OOP',
    slug: 'oop',
    description: 'Object-Oriented Concepts, SOLID Principles & Design Patterns',
    icon: 'blocks',
    sortOrder: 5,
  },
  {
    name: 'Machine Learning',
    slug: 'machine-learning',
    description: 'Supervised & Unsupervised Models, Bias-Variance & Evaluation',
    icon: 'bot',
    sortOrder: 6,
  },
  {
    name: 'Deep Learning',
    slug: 'deep-learning',
    description: 'Neural Networks, Backprop, CNNs, RNNs & Transformers',
    icon: 'sparkles',
    sortOrder: 7,
  },
  {
    name: 'Resume',
    slug: 'resume',
    description: 'Project Deep-Dives, STAR Behavioral Questions & HR Prep',
    icon: 'file-text',
    sortOrder: 8,
  },
];
