#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const readline = require('readline');

// Paths
const ROOT_DIR = path.join(__dirname, '..');
const TASKS_DIR = path.join(ROOT_DIR, 'tasks');
const TEMPLATES_DIR = path.join(ROOT_DIR, 'templates');
const CONFIG_PATH = path.join(ROOT_DIR, 'config.json');

// Ensure directories exist
if (!fs.existsSync(TASKS_DIR)) {
  fs.mkdirSync(TASKS_DIR, { recursive: true });
}

// Load config
const config = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));

// Create CLI interface
const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

// Helper functions
function generateId() {
  return `task-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
}

function saveTask(task) {
  const filePath = path.join(TASKS_DIR, `${task.id}.json`);
  fs.writeFileSync(filePath, JSON.stringify(task, null, 2));
  console.log(`Task saved: ${task.id}`);
}

// Calculate completion percentage based on subtasks
function calculateCompletionPercentage(task) {
  if (!task.subtasks || task.subtasks.length === 0) {
    return task.status === 'completed' ? 100 : 0;
  }
  
  const completedSubtasks = task.subtasks.filter(subtask => subtask.completed).length;
  return Math.round((completedSubtasks / task.subtasks.length) * 100);
}

// List all tasks, excluding completed tasks
function listTasks(status = null) {
  const files = fs.readdirSync(TASKS_DIR).filter(file => file.endsWith('.json'));
  
  if (files.length === 0) {
    console.log('No tasks found.');
    return;
  }

  const tasks = files.map(file => {
    const filePath = path.join(TASKS_DIR, file);
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  }).filter(task => {
    if (status) {
      return task.status === status;
    }
    // If no status filter, skip completed tasks
    return task.status !== 'completed';
  });

  // Sort by priority
  const priorityRank = {
    'critical': 0,
    'high': 1,
    'medium': 2,
    'low': 3
  };

  tasks.sort((a, b) => {
    return priorityRank[a.priority] - priorityRank[b.priority];
  });

  console.log('\n===== TASKS =====');
  tasks.forEach(task => {
    const completionPercentage = calculateCompletionPercentage(task);
    console.log(`[${task.id}] [${task.priority}] [${task.status}] [${completionPercentage}%] ${task.title}`);
  });
  console.log('=================\n');
}

function getNextTasks() {
  const files = fs.readdirSync(TASKS_DIR).filter(file => file.endsWith('.json'));
  
  if (files.length === 0) {
    console.log('No tasks found.');
    return;
  }

  const tasks = files.map(file => {
    const filePath = path.join(TASKS_DIR, file);
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  }).filter(task => task.status !== 'completed');

  // Sort by priority
  const priorityRank = {
    'critical': 0,
    'high': 1,
    'medium': 2,
    'low': 3
  };

  tasks.sort((a, b) => {
    return priorityRank[a.priority] - priorityRank[b.priority];
  });

  console.log('\n===== NEXT TASKS =====');
  // Show up to 10 tasks
  tasks.slice(0, 10).forEach(task => {
    const completionPercentage = calculateCompletionPercentage(task);
    console.log(`[${task.id}] [${task.priority}] [${task.status}] [${completionPercentage}%] ${task.title}`);
  });
  console.log('======================\n');
}

function createTask() {
  const templatePath = path.join(TEMPLATES_DIR, 'task-template.json');
  const template = JSON.parse(fs.readFileSync(templatePath, 'utf8'));
  
  template.id = generateId();
  template.createdAt = new Date().toISOString();
  template.updatedAt = new Date().toISOString();

  rl.question('Task title: ', (title) => {
    template.title = title;
    
    rl.question('Description: ', (description) => {
      template.description = description;
      
      console.log('Categories: ' + config.taskCategories.join(', '));
      rl.question('Category: ', (category) => {
        template.category = category;
        
        console.log('Priority levels: ' + config.priorityLevels.join(', '));
        rl.question('Priority (default: medium): ', (priority) => {
          template.priority = priority || 'medium';
          
          saveTask(template);
          rl.close();
        });
      });
    });
  });
}

function showHelp() {
  console.log(`
Available commands:
  init                  - Initialize task master
  create                - Create a new task
  list                  - List all tasks (except completed)
  list <status>         - List tasks with specific status
  next                  - Show up to 10 highest priority tasks
  complete <task-id>    - Mark a task as completed
  help                  - Show this help message
  `);
}

// Command handler
const command = process.argv[2];
const arg = process.argv[3];

switch (command) {
  case 'init':
    console.log('Task Master initialized.');
    break;
  case 'create':
    createTask();
    break;
  case 'list':
    listTasks(arg);
    break;
  case 'next':
    getNextTasks();
    break;
  case 'complete':
    if (!arg) {
      console.log('Error: Task ID required');
      break;
    }
    const taskPath = path.join(TASKS_DIR, `${arg}.json`);
    if (fs.existsSync(taskPath)) {
      const task = JSON.parse(fs.readFileSync(taskPath, 'utf8'));
      task.status = 'completed';
      task.completedAt = new Date().toISOString();
      task.updatedAt = new Date().toISOString();
      saveTask(task);
      console.log(`Task ${arg} marked as completed.`);
    } else {
      console.log(`Task ${arg} not found.`);
    }
    rl.close();
    break;
  case 'help':
  default:
    showHelp();
    rl.close();
    break;
}

// If we haven't closed the readline interface in a command, do it here
if (!['create', 'complete'].includes(command)) {
  rl.close();
} 