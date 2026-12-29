import type { Difficulty } from '@prisma/client';

export interface StarterFaqItem {
  sectionSlug: string;
  title: string;
  answer: string;
  difficulty: Difficulty;
  tags: string[];
}

export const STARTER_FAQS: StarterFaqItem[] = [
  // DSA (6)
  {
    sectionSlug: 'dsa',
    title: 'What is the difference between Big-O, Big-Omega, and Big-Theta notation?',
    answer:
      '• Big-O (O): Upper bound (worst-case growth rate).\n• Big-Omega (Ω): Lower bound (best-case growth rate).\n• Big-Theta (Θ): Tight bound (both upper and lower bound match).\n\nIn interviews, Big-O usually refers to the tightest worst-case upper bound for both time and auxiliary space.',
    difficulty: 'EASY',
    tags: ['faq', 'complexity'],
  },
  {
    sectionSlug: 'dsa',
    title: 'Array vs Linked List: when should you choose each?',
    answer:
      '• Array: O(1) random access by index, great cache locality, fixed size (or amortized O(1) append in dynamic arrays), O(n) mid-insert/delete.\n• Linked List: O(1) insert/delete given a node pointer, dynamic size with no reallocation, O(n) lookup, extra pointer memory per node.',
    difficulty: 'EASY',
    tags: ['faq', 'arrays', 'linked-list'],
  },
  {
    sectionSlug: 'dsa',
    title: 'How does a HashMap work internally and handle collisions?',
    answer:
      '1. Computes hash(key) and maps it to a bucket index (hash & (capacity - 1)).\n2. Collisions are resolved via Separate Chaining (linked list / balanced tree when bucket grows large, as in Java 8+) or Open Addressing (linear/quadratic probing, double hashing).\n3. Average O(1) get/put; resizes (rehashes) when load factor exceeds threshold (e.g., 0.75).',
    difficulty: 'MEDIUM',
    tags: ['faq', 'hashing'],
  },
  {
    sectionSlug: 'dsa',
    title: 'BFS vs DFS: how do they differ and when is each preferred?',
    answer:
      '• BFS uses a Queue, explores level-by-level, and guarantees the shortest path in unweighted graphs.\n• DFS uses a Stack/Recursion, explores deep paths first, uses less memory on wide graphs, and is ideal for cycle detection, topological sort, and backtracking.',
    difficulty: 'EASY',
    tags: ['faq', 'graphs', 'trees'],
  },
  {
    sectionSlug: 'dsa',
    title: 'When do you apply Sliding Window vs Two Pointers?',
    answer:
      '• Sliding Window: Contiguous subarrays/substrings with a monotonic condition (fixed size k, or expand right / shrink left while constraint breaks). Runs in O(n).\n• Two Pointers: Sorted arrays (pair sum, 3Sum), partitioning, or fast/slow cycle detection.',
    difficulty: 'MEDIUM',
    tags: ['faq', 'patterns'],
  },
  {
    sectionSlug: 'dsa',
    title: 'Dynamic Programming: Memoization (Top-Down) vs Tabulation (Bottom-Up)?',
    answer:
      '• Identify overlapping subproblems + optimal substructure.\n• Memoization: Recursive + cache; only solves needed states, easy to write, uses call stack.\n• Tabulation: Iterative DP table from base cases; avoids stack overflow and makes space optimization (1D rolling array) straightforward.',
    difficulty: 'MEDIUM',
    tags: ['faq', 'dp'],
  },

  // SQL (6)
  {
    sectionSlug: 'sql',
    title: 'What is the difference between WHERE, GROUP BY, and HAVING?',
    answer:
      'Execution order: FROM -> WHERE -> GROUP BY -> HAVING -> SELECT -> ORDER BY.\n• WHERE filters individual rows BEFORE grouping (cannot use aggregate functions like SUM/COUNT).\n• GROUP BY aggregates rows sharing column values.\n• HAVING filters grouped/aggregated results AFTER GROUP BY.',
    difficulty: 'EASY',
    tags: ['faq', 'queries'],
  },
  {
    sectionSlug: 'sql',
    title: 'Explain INNER JOIN, LEFT JOIN, RIGHT JOIN, and FULL OUTER JOIN.',
    answer:
      '• INNER JOIN: Only matching rows from both tables.\n• LEFT JOIN: All rows from left table + matched rows from right (NULL if no match).\n• RIGHT JOIN: All rows from right table + matched rows from left.\n• FULL OUTER JOIN: All rows from both tables, with NULLs where no match exists.',
    difficulty: 'EASY',
    tags: ['faq', 'joins'],
  },
  {
    sectionSlug: 'sql',
    title: 'Clustered vs Non-Clustered Index in SQL?',
    answer:
      '• Clustered Index determines the physical storage order of table rows (only 1 per table, usually Primary Key). Very fast for range scans.\n• Non-Clustered Index is a separate B-Tree storing indexed key + pointer (row ID / clustered key) to the actual row. A table can have many non-clustered indexes; speeds up reads at slight write overhead.',
    difficulty: 'MEDIUM',
    tags: ['faq', 'indexing'],
  },
  {
    sectionSlug: 'sql',
    title: 'Explain ACID properties in database transactions.',
    answer:
      '• Atomicity: All operations succeed together or roll back completely.\n• Consistency: Transactions transition the DB from one valid state to another preserving constraints.\n• Isolation: Concurrent transactions do not corrupt each other (controlled via isolation levels).\n• Durability: Committed data survives crashes via write-ahead logs.',
    difficulty: 'MEDIUM',
    tags: ['faq', 'transactions'],
  },
  {
    sectionSlug: 'sql',
    title: 'Explain Database Normalization (1NF, 2NF, 3NF, BCNF).',
    answer:
      '• 1NF: Atomic cell values, no repeating groups.\n• 2NF: 1NF + no partial dependency on part of a composite primary key.\n• 3NF: 2NF + no transitive dependency (non-key attributes depend only on the key).\n• BCNF: Every determinant is a candidate key.',
    difficulty: 'MEDIUM',
    tags: ['faq', 'normalization'],
  },
  {
    sectionSlug: 'sql',
    title: 'Difference between ROW_NUMBER(), RANK(), and DENSE_RANK()?',
    answer:
      'Given ties [100, 100, 90]:\n• ROW_NUMBER(): 1, 2, 3 (always unique sequential).\n• RANK(): 1, 1, 3 (same rank for ties, skips next number).\n• DENSE_RANK(): 1, 1, 2 (same rank for ties, no gaps).\nUseful for Nth-highest salary per department with PARTITION BY.',
    difficulty: 'HARD',
    tags: ['faq', 'window-functions'],
  },

  // Operating Systems (6)
  {
    sectionSlug: 'operating-systems',
    title: 'What is the difference between a Process and a Thread?',
    answer:
      '• Process: Independent program in execution with its own isolated virtual address space, PCB, and resources. Expensive context switch.\n• Thread: Lightweight execution unit within a process; shares code, heap, and open files with sibling threads, while keeping its own stack, registers, and program counter.',
    difficulty: 'EASY',
    tags: ['faq', 'processes'],
  },
  {
    sectionSlug: 'operating-systems',
    title: 'What are the 4 Coffman conditions for Deadlock and how do we prevent it?',
    answer:
      'All 4 must hold simultaneously:\n1. Mutual Exclusion\n2. Hold and Wait\n3. No Preemption\n4. Circular Wait\n\nPrevention breaks at least one — e.g., enforcing a global lock acquisition ordering breaks Circular Wait.',
    difficulty: 'MEDIUM',
    tags: ['faq', 'deadlock'],
  },
  {
    sectionSlug: 'operating-systems',
    title: 'Explain Virtual Memory, Paging, and Page Faults.',
    answer:
      '• Virtual Memory gives each process a contiguous logical address space backed by RAM + disk swap.\n• Paging splits logical memory into fixed-size Pages and physical RAM into Frames, mapped via Page Tables (accelerated by TLB).\n• Page Fault occurs when a referenced page is not in RAM; OS loads it from disk and updates the page table.',
    difficulty: 'MEDIUM',
    tags: ['faq', 'memory'],
  },
  {
    sectionSlug: 'operating-systems',
    title: 'Mutex vs Semaphore: what is the difference?',
    answer:
      '• Mutex: Binary locking mechanism with ownership — only the thread that locked it can unlock it (protects critical sections).\n• Semaphore: Signaling counter (wait/signal) with no strict ownership; a binary semaphore (0/1) or counting semaphore (N) coordinates access across N resources or producer-consumer signals.',
    difficulty: 'MEDIUM',
    tags: ['faq', 'concurrency'],
  },
  {
    sectionSlug: 'operating-systems',
    title: 'Compare FCFS, SJF, Round Robin, and Priority Scheduling.',
    answer:
      '• FCFS: Simple FIFO, suffers from Convoy Effect.\n• SJF / SRTF: Optimal average waiting time, can cause starvation of long jobs.\n• Round Robin: Fixed time quantum; fair and responsive for time-sharing systems.\n• Priority: Runs highest priority first; fix starvation using Aging.',
    difficulty: 'EASY',
    tags: ['faq', 'scheduling'],
  },
  {
    sectionSlug: 'operating-systems',
    title: 'What is Thrashing and how can the OS mitigate it?',
    answer:
      'Thrashing occurs when the system spends more time swapping pages between RAM and disk than executing instructions because active processes exceed available frames.\nFixes: Working-Set model, Page Fault Frequency (PFF) control, suspending low-priority processes, or adding RAM.',
    difficulty: 'HARD',
    tags: ['faq', 'memory'],
  },

  // Computer Networks (6)
  {
    sectionSlug: 'computer-networks',
    title: 'Name the 7 layers of the OSI model vs the 4-layer TCP/IP model.',
    answer:
      'OSI (top to bottom): Application, Presentation, Session, Transport, Network, Data Link, Physical.\nTCP/IP: Application (combines OSI 5–7), Transport (TCP/UDP), Internet (IP), Network Access (Link + Physical).',
    difficulty: 'EASY',
    tags: ['faq', 'osi'],
  },
  {
    sectionSlug: 'computer-networks',
    title: 'TCP vs UDP: key differences and real-world use cases?',
    answer:
      '• TCP: Connection-oriented, reliable delivery (ACKs, retransmissions), ordered packets, flow & congestion control. Used for HTTP/HTTPS, SSH, SQL/databases.\n• UDP: Connectionless, lightweight header, no ordering/retransmission guarantees, low latency. Used for DNS, video streaming, VoIP, online gaming.',
    difficulty: 'EASY',
    tags: ['faq', 'transport'],
  },
  {
    sectionSlug: 'computer-networks',
    title: 'How does the TCP 3-Way Handshake work?',
    answer:
      '1. SYN: Client sends SYN with initial sequence number (seq = x).\n2. SYN-ACK: Server replies with SYN (seq = y) and ACK (ack = x + 1).\n3. ACK: Client sends ACK (ack = y + 1).\nConnection is now ESTABLISHED and full-duplex data transfer begins.',
    difficulty: 'MEDIUM',
    tags: ['faq', 'tcp'],
  },
  {
    sectionSlug: 'computer-networks',
    title: 'What happens when you type a URL in the browser and press Enter?',
    answer:
      '1. Browser parses URL and checks cache -> OS/router/ISP DNS lookup resolves domain to IP.\n2. TCP 3-way handshake + TLS handshake (for HTTPS) on port 443.\n3. Browser sends HTTP GET request -> Server/CDN responds with HTML.\n4. Browser parses HTML/CSS/JS, builds DOM + CSSOM, runs layout/paint, and fetches API data.',
    difficulty: 'MEDIUM',
    tags: ['faq', 'web', 'dns'],
  },
  {
    sectionSlug: 'computer-networks',
    title: 'How does HTTPS secure traffic compared to HTTP?',
    answer:
      'HTTPS wraps HTTP inside TLS:\n1. Authentication: Server presents a CA-signed X.509 certificate.\n2. Key Exchange (Asymmetric, e.g., ECDHE): Client and server agree on a shared session key.\n3. Encrypted Data (Symmetric, e.g., AES-GCM): Fast encryption + integrity (MAC/AEAD) for all payloads.',
    difficulty: 'MEDIUM',
    tags: ['faq', 'security', 'https'],
  },
  {
    sectionSlug: 'computer-networks',
    title: 'What are DNS, ARP, and NAT?',
    answer:
      '• DNS: Translates human domain names (example.com) into IP addresses.\n• ARP: Resolves a local IPv4 address into a Layer-2 MAC address within a LAN.\n• NAT: Translates private LAN IPs (e.g., 192.168.x.x) to a shared public IPv4 address at the router.',
    difficulty: 'MEDIUM',
    tags: ['faq', 'protocols'],
  },

  // OOP (6)
  {
    sectionSlug: 'oop',
    title: 'Explain the 4 pillars of Object-Oriented Programming.',
    answer:
      '• Encapsulation: Bundling data + methods and restricting direct access via visibility modifiers.\n• Abstraction: Exposing essential behavior while hiding internal implementation details.\n• Inheritance: Reusing and extending behavior from a parent class (is-a).\n• Polymorphism: Same interface/method behaving differently across types.',
    difficulty: 'EASY',
    tags: ['faq', 'pillars'],
  },
  {
    sectionSlug: 'oop',
    title: 'Compile-time (Overloading) vs Runtime (Overriding) Polymorphism?',
    answer:
      '• Overloading (Compile-time / Static): Same method name with different parameter lists within the same class; resolved at compile time.\n• Overriding (Runtime / Dynamic): Subclass provides a specific implementation of a parent method with the same signature; resolved at runtime via dynamic dispatch (vtable).',
    difficulty: 'EASY',
    tags: ['faq', 'polymorphism'],
  },
  {
    sectionSlug: 'oop',
    title: 'Abstract Class vs Interface: when to use which?',
    answer:
      '• Abstract Class: Can hold state (fields), constructors, and concrete + abstract methods; single inheritance ("is-a" shared base).\n• Interface: Defines a capability contract ("can-do"); a class can implement multiple interfaces, enabling loose coupling and dependency injection.',
    difficulty: 'MEDIUM',
    tags: ['faq', 'design'],
  },
  {
    sectionSlug: 'oop',
    title: 'Summarize the 5 SOLID principles.',
    answer:
      '• S (Single Responsibility): A class should have one reason to change.\n• O (Open/Closed): Open for extension, closed for modification.\n• L (Liskov Substitution): Subtypes must be substitutable for their base types.\n• I (Interface Segregation): Prefer small, focused interfaces over fat ones.\n• D (Dependency Inversion): Depend on abstractions, not concrete implementations.',
    difficulty: 'MEDIUM',
    tags: ['faq', 'solid'],
  },
  {
    sectionSlug: 'oop',
    title: 'Why prefer Composition over Inheritance?',
    answer:
      'Inheritance creates tight coupling to parent implementation details and rigid hierarchies. Composition ("has-a") delegates behavior to injected components, letting you swap strategies at runtime and avoid fragile base-class bugs.',
    difficulty: 'MEDIUM',
    tags: ['faq', 'design'],
  },
  {
    sectionSlug: 'oop',
    title: 'Explain Singleton vs Factory Design Pattern.',
    answer:
      '• Singleton: Ensures only one instance exists globally (e.g., config/logger); must handle thread-safety (double-checked locking / enum) and watch out for hidden global state in tests.\n• Factory: Centralizes object creation behind an interface so callers do not hardcode concrete classes.',
    difficulty: 'HARD',
    tags: ['faq', 'patterns'],
  },

  // Machine Learning (6)
  {
    sectionSlug: 'machine-learning',
    title: 'Supervised vs Unsupervised vs Reinforcement Learning?',
    answer:
      '• Supervised: Learns mapping X -> Y from labeled data (classification, regression).\n• Unsupervised: Finds hidden structure in unlabeled data (clustering, PCA, anomaly detection).\n• Reinforcement: Agent learns a policy by taking actions in an environment to maximize cumulative reward.',
    difficulty: 'EASY',
    tags: ['faq', 'basics'],
  },
  {
    sectionSlug: 'machine-learning',
    title: 'Explain the Bias-Variance Tradeoff, Overfitting, and Underfitting.',
    answer:
      '• High Bias (Underfitting): Model is too simple; high training & test error.\n• High Variance (Overfitting): Model memorizes training noise; low training error, high test error.\nFix overfitting: more data, simpler model, regularization (L1/L2), dropout, cross-validation.',
    difficulty: 'EASY',
    tags: ['faq', 'generalization'],
  },
  {
    sectionSlug: 'machine-learning',
    title: 'L1 (Lasso) vs L2 (Ridge) Regularization?',
    answer:
      '• L1 adds λ Σ|w| -> produces sparse weights (drives unimportant features to exact 0, acting as feature selection).\n• L2 adds λ Σw² -> shrinks all weights smoothly toward 0 without zeroing them out; handles collinear features well.',
    difficulty: 'MEDIUM',
    tags: ['faq', 'regularization'],
  },
  {
    sectionSlug: 'machine-learning',
    title: 'Precision, Recall, F1-Score, and ROC-AUC: when does each matter?',
    answer:
      '• Precision = TP / (TP + FP): Crucial when false positives are costly (spam filter).\n• Recall = TP / (TP + FN): Crucial when missing positives is costly (cancer screening, fraud).\n• F1 = Harmonic mean of Precision & Recall (great for imbalanced classes).\n• ROC-AUC measures ranking quality across all classification thresholds.',
    difficulty: 'MEDIUM',
    tags: ['faq', 'metrics'],
  },
  {
    sectionSlug: 'machine-learning',
    title: 'Bagging (Random Forest) vs Boosting (XGBoost / Gradient Boosting)?',
    answer:
      '• Bagging: Trains independent trees in parallel on bootstrap samples and averages/votes -> reduces variance.\n• Boosting: Trains trees sequentially where each new tree corrects the residual errors of prior trees -> reduces bias (watch for overfitting via learning rate & depth).',
    difficulty: 'MEDIUM',
    tags: ['faq', 'ensembles'],
  },
  {
    sectionSlug: 'machine-learning',
    title: 'What is Data Leakage and how does Cross-Validation prevent overfitting?',
    answer:
      '• Data Leakage: Information from the test/validation set (or future target) leaks into training (e.g., fitting StandardScaler before train/test split), inflating metrics.\n• K-Fold CV splits data into K folds, fitting preprocessing INSIDE each fold and averaging validation scores.',
    difficulty: 'MEDIUM',
    tags: ['faq', 'validation'],
  },

  // Deep Learning (6)
  {
    sectionSlug: 'deep-learning',
    title: 'What causes Vanishing & Exploding Gradients and how do we fix them?',
    answer:
      'Repeatedly multiplying small (<1) or large (>1) derivatives across many layers during backpropagation shrinks or blows up early-layer gradients.\nFixes: ReLU/GELU activations, proper initialization (He/Xavier), Residual/Skip connections (ResNet), Batch/Layer Norm, and Gradient Clipping.',
    difficulty: 'MEDIUM',
    tags: ['faq', 'backprop'],
  },
  {
    sectionSlug: 'deep-learning',
    title: 'Compare Sigmoid, Tanh, ReLU, GELU, and Softmax activations.',
    answer:
      '• Sigmoid (0,1): Binary output probability; saturates at extremes.\n• Tanh (-1,1): Zero-centered; still saturates.\n• ReLU max(0,x): Fast, non-saturating for x>0 (watch dying ReLU).\n• GELU: Smooth ReLU variant standard in Transformers.\n• Softmax: Converts logits into a probability distribution summing to 1.',
    difficulty: 'EASY',
    tags: ['faq', 'activations'],
  },
  {
    sectionSlug: 'deep-learning',
    title: 'Batch Normalization vs Layer Normalization?',
    answer:
      '• BatchNorm normalizes across the batch dimension per feature/channel (standard in CNNs; depends on batch size & needs running stats at inference).\n• LayerNorm normalizes across features within each single sample (independent of batch size; standard in Transformers/RNNs).',
    difficulty: 'MEDIUM',
    tags: ['faq', 'normalization'],
  },
  {
    sectionSlug: 'deep-learning',
    title: 'How do CNNs work? Explain Convolution, Stride, Padding, and Pooling.',
    answer:
      '• Convolution slides learned filters across spatial inputs to extract local translation-invariant features.\n• Padding preserves spatial dimensions at borders; Stride controls step size.\n• Pooling (Max/Avg) downsamples feature maps to reduce parameters and expand the receptive field.',
    difficulty: 'EASY',
    tags: ['faq', 'cnn'],
  },
  {
    sectionSlug: 'deep-learning',
    title: 'Why did Transformers replace RNNs/LSTMs for sequence modeling?',
    answer:
      'RNNs/LSTMs process tokens sequentially (O(n) steps, hard to parallelize) and struggle with very long-range dependencies.\nTransformers use Self-Attention (Q, K, V) + Positional Encodings to attend across all tokens in parallel in O(1) sequential depth, capturing global context cleanly.',
    difficulty: 'HARD',
    tags: ['faq', 'transformers'],
  },
  {
    sectionSlug: 'deep-learning',
    title: 'How do Dropout and the Adam Optimizer work?',
    answer:
      '• Dropout randomly zeros activations with probability p during training (scaled at test time) to prevent co-adaptation and reduce overfitting.\n• Adam combines Momentum (1st moment of gradients) + RMSProp (adaptive per-parameter scaling via 2nd moment) with bias correction.',
    difficulty: 'MEDIUM',
    tags: ['faq', 'optimization'],
  },

  // Resume (6)
  {
    sectionSlug: 'resume',
    title: 'How do you structure "Tell me about yourself" in 60 seconds?',
    answer:
      'Use Present -> Past -> Future:\n1. Present: Degree, specialization, and strongest technical focus.\n2. Past: 1–2 concrete projects or internships with measurable outcomes.\n3. Future: Why this specific role/company excites you right now.',
    difficulty: 'EASY',
    tags: ['faq', 'behavioral'],
  },
  {
    sectionSlug: 'resume',
    title: 'Explain the STAR framework for behavioral interview questions.',
    answer:
      '• Situation: Brief context (1–2 sentences).\n• Task: What you owned or needed to solve.\n• Action: Specific technical/team steps YOU took ("I", not "we").\n• Result: Quantified outcome + what you learned.',
    difficulty: 'EASY',
    tags: ['faq', 'star'],
  },
  {
    sectionSlug: 'resume',
    title: 'How should you walk through your flagship project on your resume?',
    answer:
      'Cover 4 points concisely:\n1. Problem & who benefits.\n2. Architecture & tech choices (and why you picked them over alternatives).\n3. Hardest technical bottleneck you solved (DB query, latency, accuracy, concurrency).\n4. Measurable result or live deployment link.',
    difficulty: 'MEDIUM',
    tags: ['faq', 'projects'],
  },
  {
    sectionSlug: 'resume',
    title: 'How do you answer "Tell me about a mistake or tough bug you faced"?',
    answer:
      'Pick a real technical issue (not a disguised humblebrag), take ownership without blaming teammates, explain how you debugged systematically (logs, reproduction, root cause), and highlight the permanent safeguard/test you added afterward.',
    difficulty: 'MEDIUM',
    tags: ['faq', 'behavioral'],
  },
  {
    sectionSlug: 'resume',
    title: 'How to answer "Why do you want to join this company / role?"',
    answer:
      'Connect 3 things:\n1. A specific product, engineering blog, or scale challenge at the company.\n2. How your past projects/skills map directly to that work.\n3. What you want to learn and contribute in your first 6–12 months.',
    difficulty: 'EASY',
    tags: ['faq', 'hr'],
  },
  {
    sectionSlug: 'resume',
    title: 'What are smart questions to ask the interviewer at the end?',
    answer:
      '• "What does success look like in the first 90 days for someone joining this team?"\n• "What is the biggest technical bottleneck or architecture shift your team is tackling this quarter?"\n• "How do code reviews, testing, and mentoring work for new grads/interns?"',
    difficulty: 'EASY',
    tags: ['faq', 'questions'],
  },
];
