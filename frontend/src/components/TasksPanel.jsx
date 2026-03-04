/**
 * Tasks Panel Component
 * Displays and manages tasks for an issue
 * Implements requirements: REQ 31, 36, 39-43, 70, 73-74, 78
 */

import { useState, useEffect } from 'react';
import { tasksApi, lookupsApi } from '../services/api';

const TasksPanel = ({ issueId, onTaskUpdate }) => {
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAddTask, setShowAddTask] = useState(false);
  const [taskTypes, setTaskTypes] = useState([]);
  const [users, setUsers] = useState([]);
  const [newTask, setNewTask] = useState({
    taskType: '',
    description: '',
    assigneeId: '',
    dueDate: '',
    priority: 'Medium'
  });

  useEffect(() => {
    loadTasks();
    loadLookups();
  }, [issueId]);

  const loadTasks = async () => {
    try {
      setLoading(true);
      const response = await tasksApi.getByIssue(issueId);
      setTasks(response.data || []);
    } catch (error) {
      console.error('Failed to load tasks:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadLookups = async () => {
    try {
      const [typesRes, usersRes] = await Promise.all([
        lookupsApi.getTaskTypes(),
        lookupsApi.getUsers()
      ]);
      setTaskTypes(typesRes.data || []);
      setUsers(usersRes.data || []);
    } catch (error) {
      console.error('Failed to load lookups:', error);
    }
  };

  const handleAddTask = async () => {
    try {
      await tasksApi.create({
        issueId,
        ...newTask
      });
      setNewTask({
        taskType: '',
        description: '',
        assigneeId: '',
        dueDate: '',
        priority: 'Medium'
      });
      setShowAddTask(false);
      loadTasks();
      onTaskUpdate?.();
    } catch (error) {
      console.error('Failed to add task:', error);
    }
  };

  const handleCompleteTask = async (taskId) => {
    try {
      await tasksApi.complete(taskId);
      loadTasks();
      onTaskUpdate?.();
    } catch (error) {
      console.error('Failed to complete task:', error);
    }
  };

  const handleReopenTask = async (taskId) => {
    try {
      await tasksApi.reopen(taskId, 'Reopened by user');
      loadTasks();
      onTaskUpdate?.();
    } catch (error) {
      console.error('Failed to reopen task:', error);
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'Completed': return 'bg-green-100 text-green-800';
      case 'In Progress': return 'bg-blue-100 text-blue-800';
      case 'Blocked': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getPriorityColor = (priority) => {
    switch (priority) {
      case 'Critical': return 'text-red-600';
      case 'High': return 'text-orange-600';
      case 'Medium': return 'text-yellow-600';
      default: return 'text-gray-600';
    }
  };

  const isOverdue = (dueDate) => {
    return new Date(dueDate) < new Date() && dueDate;
  };

  if (loading) {
    return <div className="p-4 text-center">Loading tasks...</div>;
  }

  return (
    <div className="bg-white rounded-lg shadow">
      <div className="p-4 border-b flex justify-between items-center">
        <h3 className="text-lg font-semibold">Tasks ({tasks.length})</h3>
        <button
          onClick={() => setShowAddTask(!showAddTask)}
          className="px-3 py-1.5 bg-blue-600 text-white rounded hover:bg-blue-700 text-sm"
        >
          {showAddTask ? 'Cancel' : '+ Add Task'}
        </button>
      </div>

      {/* Add Task Form */}
      {showAddTask && (
        <div className="p-4 bg-gray-50 border-b">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Task Type *
              </label>
              <select
                value={newTask.taskType}
                onChange={(e) => setNewTask({ ...newTask, taskType: e.target.value })}
                className="w-full px-3 py-2 border rounded-md"
              >
                <option value="">Select type...</option>
                {taskTypes.map((type) => (
                  <option key={type.id} value={type.id}>{type.name}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Assignee *
              </label>
              <select
                value={newTask.assigneeId}
                onChange={(e) => setNewTask({ ...newTask, assigneeId: e.target.value })}
                className="w-full px-3 py-2 border rounded-md"
              >
                <option value="">Select assignee...</option>
                {users.map((user) => (
                  <option key={user.id} value={user.id}>{user.name}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Due Date *
              </label>
              <input
                type="date"
                value={newTask.dueDate}
                onChange={(e) => setNewTask({ ...newTask, dueDate: e.target.value })}
                className="w-full px-3 py-2 border rounded-md"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Priority
              </label>
              <select
                value={newTask.priority}
                onChange={(e) => setNewTask({ ...newTask, priority: e.target.value })}
                className="w-full px-3 py-2 border rounded-md"
              >
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
                <option value="Critical">Critical</option>
              </select>
            </div>

            <div className="col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Description
              </label>
              <textarea
                value={newTask.description}
                onChange={(e) => setNewTask({ ...newTask, description: e.target.value })}
                className="w-full px-3 py-2 border rounded-md"
                rows={2}
              />
            </div>
          </div>

          <div className="mt-4 flex justify-end">
            <button
              onClick={handleAddTask}
              disabled={!newTask.taskType || !newTask.assigneeId || !newTask.dueDate}
              className="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700 disabled:opacity-50"
            >
              Create Task
            </button>
          </div>
        </div>
      )}

      {/* Tasks List */}
      <div className="divide-y">
        {tasks.length === 0 ? (
          <div className="p-8 text-center text-gray-500">
            No tasks yet. Click "Add Task" to create one.
          </div>
        ) : (
          tasks.map((task) => (
            <div key={task.id} className="p-4 hover:bg-gray-50">
              <div className="flex justify-between items-start">
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span className={`px-2 py-0.5 rounded text-xs ${getStatusColor(task.status)}`}>
                      {task.status}
                    </span>
                    <span className={`text-xs font-medium ${getPriorityColor(task.priority)}`}>
                      {task.priority}
                    </span>
                    {isOverdue(task.dueDate) && task.status !== 'Completed' && (
                      <span className="px-2 py-0.5 bg-red-600 text-white rounded text-xs">
                        OVERDUE
                      </span>
                    )}
                  </div>
                  <h4 className="font-medium mt-1">{task.taskTypeName || task.taskType}</h4>
                  {task.description && (
                    <p className="text-sm text-gray-600 mt-1">{task.description}</p>
                  )}
                  <div className="flex gap-4 mt-2 text-xs text-gray-500">
                    <span>Assignee: {task.assigneeName || 'Unassigned'}</span>
                    <span>Due: {task.dueDate ? new Date(task.dueDate).toLocaleDateString() : 'Not set'}</span>
                  </div>
                </div>

                <div className="flex gap-2">
                  {task.status !== 'Completed' ? (
                    <button
                      onClick={() => handleCompleteTask(task.id)}
                      className="px-3 py-1 text-xs bg-green-100 text-green-700 rounded hover:bg-green-200"
                    >
                      Complete
                    </button>
                  ) : (
                    <button
                      onClick={() => handleReopenTask(task.id)}
                      className="px-3 py-1 text-xs bg-gray-100 text-gray-700 rounded hover:bg-gray-200"
                    >
                      Reopen
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default TasksPanel;
