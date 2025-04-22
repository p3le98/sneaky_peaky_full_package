# Sneaky Peaky Task Master

A simplified task management system for the Sneaky Peaky project, inspired by [claude-task-master](https://github.com/eyaltoledano/claude-task-master) but without the need for external API dependencies.

## Features

- File-based task tracking
- Priority-based task ordering
- Simple CLI interface
- Support for subtasks and dependencies
- No external API dependencies

## Installation

```bash
# Install dependencies
cd taskmaster
npm install

# Make the CLI executable
chmod +x scripts/taskmaster.js
```

## Usage

### Basic Commands

```bash
# Create a new task
node scripts/taskmaster.js create

# List all tasks
node scripts/taskmaster.js list

# List tasks with a specific status
node scripts/taskmaster.js list todo

# Show highest priority tasks
node scripts/taskmaster.js next

# Mark a task as completed
node scripts/taskmaster.js complete task-id

# Show help
node scripts/taskmaster.js help
```

### Task Structure

Tasks include the following information:
- `id`: Unique identifier for the task
- `title`: Short description of the task
- `description`: Detailed information about the task
- `category`: Task type (feature, bug, enhancement, etc.)
- `priority`: Importance level (critical, high, medium, low)
- `status`: Current state (backlog, todo, in-progress, review, completed)
- `subtasks`: List of smaller tasks that make up this task
- `dependencies`: List of tasks that need to be completed first
- `tags`: Keywords for categorizing tasks

## Customization

You can customize the task categories, priority levels, and statuses by editing the `config.json` file. 