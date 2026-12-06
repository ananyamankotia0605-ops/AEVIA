export interface LanguageTrack {
  id: string;
  name: string;
  tagline: string;
  executionMode: 'browser' | 'ai-simulated';
  executionLabel: string;
  syntaxSummary: string;
  sampleCode: string;
  sampleStdin?: string;
  learningPath: string[];
  exercises: {
    level: 'Beginner' | 'Intermediate' | 'Advanced';
    title: string;
    prompt: string;
    starterCode: string;
  }[];
  vivaQuestions: string[];
}

export const LANGUAGE_TRACKS: LanguageTrack[] = [
  {
    id: 'C',
    name: 'C',
    tagline: 'Pointers, memory layout, arrays, structures, and foundational university CS',
    executionMode: 'ai-simulated',
    executionLabel: 'AI Compiler Trace Simulation',
    syntaxSummary: 'Static types, #include <stdio.h>, printf/scanf, manual pointers (* and &), semicolon terminators.',
    sampleCode: `#include <stdio.h>

int main() {
    int arr[] = {12, 24, 36, 48, 60};
    int sum = 0;
    for (int i = 0; i < 5; i++) {
        sum += arr[i];
    }
    printf("Sum = %d\\nAverage = %.2f\\n", sum, sum / 5.0);
    return 0;
}`,
    learningPath: [
      'Variables, Data Types & Operators',
      'Control Flow (if-else, switch, loops)',
      'Functions & Recursion',
      'Arrays & Strings',
      'Pointers & Dynamic Memory (malloc/free)',
      'Structures, Unions & File I/O',
    ],
    exercises: [
      {
        level: 'Beginner',
        title: 'Reverse an Integer',
        prompt: 'Write a C program that reverses digits of an integer (e.g. 1234 -> 4321) using a while loop.',
        starterCode: '#include <stdio.h>\n\nint main() {\n    int n = 1234, rev = 0;\n    // Write loop here\n    printf("%d\\n", rev);\n    return 0;\n}',
      },
      {
        level: 'Intermediate',
        title: 'Swap Two Numbers Using Pointers',
        prompt: 'Implement void swap(int *a, int *b) and demonstrate pass-by-reference in main().',
        starterCode: '#include <stdio.h>\n\nvoid swap(int *a, int *b) {\n    // Complete swap\n}\n\nint main() {\n    int x = 10, y = 25;\n    swap(&x, &y);\n    printf("x=%d y=%d\\n", x, y);\n    return 0;\n}',
      },
      {
        level: 'Advanced',
        title: 'Singly Linked List Traversal',
        prompt: 'Create a 3-node singly linked list using struct Node and print every node value.',
        starterCode: '#include <stdio.h>\n#include <stdlib.h>\n\nstruct Node { int data; struct Node* next; };\n\nint main() {\n    // Allocate and link 3 nodes\n    return 0;\n}',
      },
    ],
    vivaQuestions: [
      'What is the difference between call by value and call by reference in C?',
      'Why does array indexing start at 0, and how does arr[i] relate to pointer arithmetic?',
      'What is a dangling pointer and how does malloc differ from calloc?',
    ],
  },
  {
    id: 'C++',
    name: 'C++',
    tagline: 'Object-oriented programming, STL containers, references, and competitive DSA',
    executionMode: 'ai-simulated',
    executionLabel: 'AI Compiler Trace Simulation',
    syntaxSummary: '#include <iostream>, std::cout/cin, classes & constructors, templates, STL vector/map.',
    sampleCode: `#include <iostream>
#include <vector>
using namespace std;

int main() {
    vector<int> nums = {5, 2, 9, 1, 7};
    int maxVal = nums[0];
    for (int x : nums) {
        if (x > maxVal) maxVal = x;
    }
    cout << "Maximum element: " << maxVal << endl;
    return 0;
}`,
    learningPath: [
      'C++ Basics, References & I/O Streams',
      'Classes, Objects & Constructors',
      'Inheritance & Runtime Polymorphism',
      'Operator Overloading & Templates',
      'Standard Template Library (vector, map, set)',
      'Exception Handling & File Streams',
    ],
    exercises: [
      {
        level: 'Beginner',
        title: 'Class Student Grade Calculator',
        prompt: 'Define a Student class with name and marks, and print Pass/Distinction.',
        starterCode: '#include <iostream>\nusing namespace std;\n\nclass Student {\npublic:\n    string name;\n    int marks;\n};\n\nint main() {\n    return 0;\n}',
      },
      {
        level: 'Intermediate',
        title: 'Two Sum with Vector & Unordered Map',
        prompt: 'Find two indices whose values sum to target in O(n) using unordered_map.',
        starterCode: '#include <iostream>\n#include <vector>\n#include <unordered_map>\nusing namespace std;\n\nint main() {\n    vector<int> a = {2, 7, 11, 15};\n    int target = 9;\n    return 0;\n}',
      },
      {
        level: 'Advanced',
        title: 'Virtual Functions & Polymorphism',
        prompt: 'Create a base Shape class with virtual double area() overridden by Circle and Rectangle.',
        starterCode: '#include <iostream>\nusing namespace std;\n\nclass Shape {\npublic:\n    virtual double area() = 0;\n};\n\nint main() {\n    return 0;\n}',
      },
    ],
    vivaQuestions: [
      'How does a virtual function enable runtime polymorphism via vtable?',
      'Compare vector and list in C++ STL in terms of memory layout and complexity.',
      'What is the Rule of Three / Rule of Five in C++?',
    ],
  },
  {
    id: 'Python',
    name: 'Python',
    tagline: 'Readable syntax, data structures, OOP, scripting, and AI/ML foundations',
    executionMode: 'ai-simulated',
    executionLabel: 'AI Interpreter Trace Simulation',
    syntaxSummary: 'Indentation blocks, dynamic typing, def functions, list/dict comprehensions, clean readability.',
    sampleCode: `scores = [78, 85, 92, 67, 90]
average = sum(scores) / len(scores)
above_avg = [s for s in scores if s > average]

print(f"Average: {average:.1f}")
print("Above average scores:", above_avg)`,
    learningPath: [
      'Variables, Strings & Control Flow',
      'Lists, Tuples, Sets & Dictionaries',
      'Functions, Scope & Lambda Expressions',
      'Object-Oriented Python',
      'File Handling, Modules & Exceptions',
      'Comprehensions, Generators & Decorators',
    ],
    exercises: [
      {
        level: 'Beginner',
        title: 'Word Frequency Counter',
        prompt: 'Count how many times each word appears in a sentence using a dictionary.',
        starterCode: 'sentence = "code learn code practice code"\n# Count frequency\n',
      },
      {
        level: 'Intermediate',
        title: 'Binary Search Function',
        prompt: 'Implement iterative binary_search(arr, target) returning index or -1.',
        starterCode: 'def binary_search(arr, target):\n    pass\n\nprint(binary_search([2, 5, 8, 12, 19], 12))',
      },
      {
        level: 'Advanced',
        title: 'Fibonacci Generator',
        prompt: 'Write a generator function fib_gen(n) that yields the first n Fibonacci numbers.',
        starterCode: 'def fib_gen(n):\n    pass\n\nprint(list(fib_gen(8)))',
      },
    ],
    vivaQuestions: [
      'What is the difference between a list and a tuple in Python?',
      'How do Python decorators and generators work internally?',
      'Explain mutable vs immutable objects with dictionary key constraints.',
    ],
  },
  {
    id: 'Java',
    name: 'Java',
    tagline: 'JVM architecture, strict OOP, interfaces, collections framework, and multithreading',
    executionMode: 'ai-simulated',
    executionLabel: 'AI JVM Trace Simulation',
    syntaxSummary: 'public class Main, static void main(String[] args), strong typing, interfaces, ArrayList/HashMap.',
    sampleCode: `import java.util.*;

public class Main {
    public static void main(String[] args) {
        List<String> topics = Arrays.asList("Loops", "Arrays", "OOP", "Threads");
        for (int i = 0; i < topics.size(); i++) {
            System.out.println((i + 1) + ". " + topics.get(i));
        }
    }
}`,
    learningPath: [
      'JVM, Data Types & Control Structures',
      'Classes, Methods & Access Modifiers',
      'Inheritance, Interfaces & Abstract Classes',
      'Exception Handling (try-catch-finally)',
      'Collections Framework (List, Set, Map)',
      'Multithreading & Streams API',
    ],
    exercises: [
      {
        level: 'Beginner',
        title: 'Palindrome String Check',
        prompt: 'Check if a given string is a palindrome without using StringBuilder.reverse().',
        starterCode: 'public class Main {\n    public static void main(String[] args) {\n        String s = "level";\n    }\n}',
      },
      {
        level: 'Intermediate',
        title: 'BankAccount Encapsulation',
        prompt: 'Create a BankAccount class with private balance, deposit(), and withdraw() validation.',
        starterCode: 'public class Main {\n    public static void main(String[] args) {\n    }\n}',
      },
      {
        level: 'Advanced',
        title: 'Custom Checked Exception',
        prompt: 'Define InvalidMarksException and throw it if marks < 0 or > 100.',
        starterCode: 'public class Main {\n    public static void main(String[] args) {\n    }\n}',
      },
    ],
    vivaQuestions: [
      'Why is Java platform-independent? Explain JDK, JRE, and JVM.',
      'What is the difference between an interface and an abstract class?',
      'Compare String, StringBuilder, and StringBuffer.',
    ],
  },
  {
    id: 'JavaScript',
    name: 'JavaScript',
    tagline: 'Closures, async/await, event loop, arrays, DOM manipulation, and web logic',
    executionMode: 'browser',
    executionLabel: 'Live Browser Web Worker Execution',
    syntaxSummary: 'let/const, arrow functions, array map/filter/reduce, objects, promises & async/await.',
    sampleCode: `const marks = [82, 91, 74, 88, 95];
const total = marks.reduce((acc, m) => acc + m, 0);
const distinction = marks.filter((m) => m >= 85);

console.log("Average:", (total / marks.length).toFixed(1));
console.log("Distinction marks:", distinction);`,
    learningPath: [
      'Variables (let/const) & Data Types',
      'Functions, Arrow Syntax & Scope',
      'Arrays & Functional Methods (map/filter/reduce)',
      'Objects, Destructuring & Spread',
      'Closures, Promises & Async/Await',
      'DOM Events & Web APIs',
    ],
    exercises: [
      {
        level: 'Beginner',
        title: 'Filter Even Squares',
        prompt: 'Given [1,2,3,4,5,6], return an array of squares of only the even numbers.',
        starterCode: 'const nums = [1, 2, 3, 4, 5, 6];\n// Use filter and map\n',
      },
      {
        level: 'Intermediate',
        title: 'Closure Counter Factory',
        prompt: 'Write createCounter(start) returning an object with increment() and value() using closures.',
        starterCode: 'function createCounter(start = 0) {\n  // Return methods\n}\nconst c = createCounter(5);\nconsole.log(c.increment(), c.increment());',
      },
      {
        level: 'Advanced',
        title: 'Group Records by Key',
        prompt: 'Group an array of student objects by branch name using reduce().',
        starterCode: 'const students = [{name:"A",branch:"CSE"},{name:"B",branch:"IT"},{name:"C",branch:"CSE"}];\n',
      },
    ],
    vivaQuestions: [
      'Explain hoisting and the temporal dead zone for let and const.',
      'What is a closure and give a practical use case.',
      'How does the JavaScript Event Loop prioritize microtasks over macrotasks?',
    ],
  },
  {
    id: 'SQL',
    name: 'SQL',
    tagline: 'Relational queries, joins, aggregations, normalization, and DBMS university exams',
    executionMode: 'browser',
    executionLabel: 'Live In-Browser Relational Engine',
    syntaxSummary: 'SELECT, FROM, WHERE, GROUP BY, HAVING, INNER/LEFT JOIN, CREATE TABLE, INSERT.',
    sampleCode: `-- Preloaded tables: Students(id, name, branch, semester, cgpa) & Courses(code, title, credits)
SELECT branch, COUNT(*) AS student_count, AVG(cgpa) AS avg_cgpa
FROM Students
GROUP BY branch
ORDER BY avg_cgpa DESC;`,
    learningPath: [
      'DDL & DML Basics (CREATE, INSERT, UPDATE)',
      'SELECT, WHERE, ORDER BY & LIKE',
      'Aggregate Functions & GROUP BY / HAVING',
      'Joins (INNER, LEFT, RIGHT, SELF)',
      'Subqueries & Views',
      'Normalization (1NF, 2NF, 3NF, BCNF) & Transactions',
    ],
    exercises: [
      {
        level: 'Beginner',
        title: 'Filter High-CGPA CSE Students',
        prompt: 'Select name and cgpa of Students in branch CSE with cgpa >= 8.5.',
        starterCode: 'SELECT name, cgpa FROM Students WHERE branch = "CSE" AND cgpa >= 8.5;',
      },
      {
        level: 'Intermediate',
        title: 'Second Highest CGPA',
        prompt: 'Write a SQL query to find the second highest CGPA from Students.',
        starterCode: 'SELECT MAX(cgpa) AS second_highest FROM Students WHERE cgpa < (SELECT MAX(cgpa) FROM Students);',
      },
      {
        level: 'Advanced',
        title: 'Branch-Wise Topper Report',
        prompt: 'Display each branch along with the maximum CGPA and count of students.',
        starterCode: 'SELECT branch, MAX(cgpa) AS top_cgpa, COUNT(*) AS total FROM Students GROUP BY branch;',
      },
    ],
    vivaQuestions: [
      'What is the difference between WHERE and HAVING clauses in SQL?',
      'Explain 2NF vs 3NF with an example of transitive dependency.',
      'Compare DELETE, TRUNCATE, and DROP commands.',
    ],
  },
  {
    id: 'HTML & CSS',
    name: 'HTML & CSS',
    tagline: 'Semantic markup, Flexbox, CSS Grid, responsive design, and forms',
    executionMode: 'browser',
    executionLabel: 'Live Sandboxed Browser Render',
    syntaxSummary: 'Semantic tags (<header>, <main>, <article>), CSS selectors, Flexbox, Grid, media queries.',
    sampleCode: `<!DOCTYPE html>
<html>
<head>
<style>
  body { font-family: sans-serif; padding: 20px; background: #f8fafc; color: #0f172a; }
  .card { background: white; border: 1px solid #cbd5e1; border-radius: 10px; padding: 16px; max-width: 360px; }
  .btn { background: #1d4ed8; color: white; border: none; padding: 8px 14px; border-radius: 6px; cursor: pointer; }
</style>
</head>
<body>
  <div class="card">
    <h3>Semantic Card Component</h3>
    <p>Built with clean HTML structure and CSS styling.</p>
    <button class="btn">Learn More</button>
  </div>
</body>
</html>`,
    learningPath: [
      'HTML5 Semantic Elements & Forms',
      'CSS Box Model, Specificity & Cascade',
      'Flexbox Layouts & Alignment',
      'CSS Grid Systems',
      'Responsive Breakpoints & Media Queries',
      'Accessibility (ARIA, Alt, Contrast)',
    ],
    exercises: [
      {
        level: 'Beginner',
        title: 'Accessible Student Registration Form',
        prompt: 'Build an HTML form with properly paired <label> elements for Name, Email, and Branch.',
        starterCode: '<form>\n  <label for="name">Full Name</label>\n  <input id="name" type="text" required />\n</form>',
      },
      {
        level: 'Intermediate',
        title: 'Responsive 3-Column Flexbox Nav',
        prompt: 'Create a horizontal navigation bar using display: flex and justify-content: space-between.',
        starterCode: '<style>\n  nav { display: flex; justify-content: space-between; padding: 12px; background: #0f172a; color: white; }\n</style>\n<nav><strong>AEVIA</strong><div>Home · Docs · Lab</div></nav>',
      },
      {
        level: 'Advanced',
        title: 'CSS Grid Dashboard Cards',
        prompt: 'Use grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)) for responsive tiles.',
        starterCode: '<style>\n  .grid { display: grid; gap: 12px; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); }\n  .tile { padding: 16px; border: 1px solid #cbd5e1; border-radius: 8px; }\n</style>\n<div class="grid"><div class="tile">Unit 1</div><div class="tile">Unit 2</div><div class="tile">Unit 3</div></div>',
      },
    ],
    vivaQuestions: [
      'Explain CSS Box Model components from inside out.',
      'When should you prefer CSS Grid over Flexbox?',
      'What is CSS specificity order (inline, ID, class, element)?',
    ],
  },
];
