

import React, { useState, useEffect } from 'react';
import ReactDOM from 'react-dom/client';
import { GoogleGenAI, Type } from "@google/genai";

// --- 1. TYPES ---
// All the data structures for the application are defined here.

interface TeamMember {
  id: string;
  name: string;
  email: string;
  phone: string;
  avatarUrl: string;
  designation: string;
  location: string;
}

type TaskStatus = 'Pending' | 'In Progress' | 'Completed';

type ReminderOption = '1 day before' | '11 hours before' | 'On due date at 11 AM';

interface Task {
  id: string;
  title: string;
  description: string;
  assignee: TeamMember;
  dueDate: string;
  status: TaskStatus;
  notificationContent: NotificationContent;
  reminders: ReminderOption[];
  completedAt?: string;
  completionNotes?: string;
}

interface NotificationContent {
    emailSubject: string;
    emailBody: string;
    whatsappMessage: string;
}

// --- 2. CONSTANTS ---
// Initial data for the team members.

const TEAM_MEMBERS: TeamMember[] = [
  { id: '1', name: 'Alice Johnson', email: 'alice@example.com', phone: '+1234567890', avatarUrl: 'https://i.pravatar.cc/150?u=alice', designation: 'Lead UX Designer', location: 'New York, NY' },
  { id: '2', name: 'Bob Williams', email: 'bob@example.com', phone: '+1987654321', avatarUrl: 'https://i.pravatar.cc/150?u=bob', designation: 'Senior Frontend Developer', location: 'San Francisco, CA' },
  { id: '3', name: 'Charlie Brown', email: 'charlie@example.com', phone: '+1122334455', avatarUrl: 'https://i.pravatar.cc/150?u=charlie', designation: 'Backend Engineer', location: 'Austin, TX' },
  { id: '4', name: 'Diana Miller', email: 'diana@example.com', phone: '+1554433221', avatarUrl: 'https://i.pravatar.cc/150?u=diana', designation: 'QA Specialist', location: 'Chicago, IL' },
];


// --- 3. GEMINI AI SERVICE ---
// This section handles all communication with the Google Gemini API.

// This tells TypeScript that a 'process' object will be available in the
// global scope at runtime, which is necessary for using environment variables.
declare const process: {
  env: {
    API_KEY: string;
  }
};

// FIX: Safely initialize the AI client. If the API key is missing, `ai` will be null.
// This prevents the app from crashing on startup if the environment variable isn't set.
const apiKey = process.env.API_KEY;
const ai = apiKey ? new GoogleGenAI({ apiKey }) : null;


const notificationSchema = {
  type: Type.OBJECT,
  properties: {
    emailSubject: {
      type: Type.STRING,
      description: "A professional and clear subject line for a task delegation email."
    },
    emailBody: {
      type: Type.STRING,
      description: "The full body of the email. It should be friendly, professional, clearly state the task, its description, and the due date. Use markdown for formatting, like using bullet points for task details."
    },
    whatsappMessage: {
      type: Type.STRING,
      description: "A concise and friendly WhatsApp message to quickly notify the person about the new task. It should mention the task title and direct them to check their email for details."
    }
  },
  required: ["emailSubject", "emailBody", "whatsappMessage"]
};

interface NotificationGenerationParams {
  taskTitle: string;
  taskDescription: string;
  assigneeName: string;
  delegatorName: string;
}

const generateNotificationMessages = async (params: NotificationGenerationParams): Promise<NotificationContent> => {
  // FIX: Check if the AI client was initialized. If not, throw a clear error.
  if (!ai) {
    throw new Error("Gemini AI service is not initialized. Please ensure the API_KEY is set in your deployment environment variables.");
  }

  const { taskTitle, taskDescription, assigneeName, delegatorName } = params;

  const prompt = `
    You are an assistant for a project manager. Your task is to generate notification content for a new task that has been delegated.
    
    Delegator: ${delegatorName}
    Assignee: ${assigneeName}
    Task Title: ${taskTitle}
    Task Description: ${taskDescription}
    
    Please generate a professional email and a concise WhatsApp message based on this information.
    The tone should be encouraging and clear.
  `;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: notificationSchema,
      },
    });

    const text = response.text;
    if (!text) {
      throw new Error("Received an empty text response from the Gemini API.");
    }

    const jsonString = text.trim();
    if (!jsonString) {
        throw new Error("Received an empty response from the Gemini API after trimming.");
    }
    const parsedResponse = JSON.parse(jsonString);
    
    if (parsedResponse.emailSubject && parsedResponse.emailBody && parsedResponse.whatsappMessage) {
        return parsedResponse as NotificationContent;
    } else {
        throw new Error("Invalid JSON structure from Gemini API");
    }

  } catch (error) {
    console.error("Error calling Gemini API:", error);
    throw new Error("Failed to generate notification content from Gemini API.");
  }
};


// --- 4. REACT COMPONENTS ---
// All the UI components that make up the application.

// --- Header Component ---
const PaperAirplaneIcon: React.FC<React.SVGProps<SVGSVGElement>> = (props) => (
  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" {...props}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M6 12L3.269 3.126A59.768 59.768 0 0121.485 12 59.77 59.77 0 013.27 20.876L5.999 12zm0 0h7.5" />
  </svg>
);
type AppView = 'delegator' | 'dashboard' | 'team';
interface HeaderProps { currentView: AppView; onViewChange: (view: AppView) => void; }
const Header: React.FC<HeaderProps> = ({ currentView, onViewChange }) => {
  const navItemClasses = "px-3 py-2 text-sm font-medium rounded-md cursor-pointer transition-colors";
  const activeClasses = "bg-indigo-100 text-indigo-700 dark:bg-indigo-900/50 dark:text-indigo-300";
  const inactiveClasses = "text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-700";
  return (
    <header className="bg-white dark:bg-slate-800 shadow-md sticky top-0 z-10">
      <div className="container mx-auto max-w-4xl px-4 py-3 flex justify-between items-center">
        <div className="flex items-center space-x-3">
          <PaperAirplaneIcon className="w-8 h-8 text-indigo-500"/>
          <h1 className="text-2xl font-bold text-slate-800 dark:text-white">Team Task Delegator <span className="text-indigo-500">AI</span></h1>
        </div>
        <nav className="flex items-center space-x-2 p-1 bg-slate-100/50 dark:bg-slate-900/50 rounded-lg">
          <button onClick={() => onViewChange('delegator')} className={`${navItemClasses} ${currentView === 'delegator' ? activeClasses : inactiveClasses}`}>Delegate</button>
          <button onClick={() => onViewChange('dashboard')} className={`${navItemClasses} ${currentView === 'dashboard' ? activeClasses : inactiveClasses}`}>Dashboard</button>
          <button onClick={() => onViewChange('team')} className={`${navItemClasses} ${currentView === 'team' ? activeClasses : inactiveClasses}`}>Team</button>
        </nav>
      </div>
    </header>
  );
};

// --- TaskForm Component ---
interface TaskFormProps { teamMembers: TeamMember[]; onAddTask: (taskData: { title: string; description: string; assigneeId: string; dueDate: string; reminders: ReminderOption[] }) => Promise<void>; isLoading: boolean; }
const LoadingSpinner: React.FC = () => (<div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>);
const reminderOptions: ReminderOption[] = ['1 day before', '11 hours before', 'On due date at 11 AM'];
const TaskForm: React.FC<TaskFormProps> = ({ teamMembers, onAddTask, isLoading }) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [assigneeId, setAssigneeId] = useState<string>(teamMembers[0]?.id || '');
  const [dueDate, setDueDate] = useState('');
  const [selectedReminders, setSelectedReminders] = useState<ReminderOption[]>([]);
  const [error, setError] = useState('');
  const handleReminderChange = (option: ReminderOption) => { setSelectedReminders(prev => prev.includes(option) ? prev.filter(r => r !== option) : [...prev, option]); };
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title || !assigneeId || !dueDate) { setError('Title, assignee, and due date are required.'); return; }
    setError('');
    onAddTask({ title, description, assigneeId, dueDate, reminders: selectedReminders });
    setTitle(''); setDescription(''); setAssigneeId(teamMembers[0]?.id || ''); setDueDate(''); setSelectedReminders([]);
  };
  return (
    <section className="bg-white dark:bg-slate-800 p-6 rounded-lg shadow-lg">
      <h2 className="text-xl font-semibold mb-4 text-slate-700 dark:text-slate-200">Delegate a New Task</h2>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="title" className="block text-sm font-medium text-slate-600 dark:text-slate-300">Task Title</label>
          <input id="title" type="text" value={title} onChange={(e) => setTitle(e.target.value)} className="mt-1 block w-full px-3 py-2 bg-white dark:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded-md shadow-sm placeholder-slate-400 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm" placeholder="e.g., Design the new landing page" required />
        </div>
        <div>
          <label htmlFor="description" className="block text-sm font-medium text-slate-600 dark:text-slate-300">Description (Optional)</label>
          <textarea id="description" value={description} onChange={(e) => setDescription(e.target.value)} rows={3} className="mt-1 block w-full px-3 py-2 bg-white dark:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded-md shadow-sm placeholder-slate-400 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm" placeholder="Add more details about the task..." />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label htmlFor="assignee" className="block text-sm font-medium text-slate-600 dark:text-slate-300">Assign To</label>
            <select id="assignee" value={assigneeId} onChange={(e) => setAssigneeId(e.target.value)} className="mt-1 block w-full pl-3 pr-10 py-2 text-base bg-white dark:bg-slate-700 border-slate-300 dark:border-slate-600 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm rounded-md" required>
                {teamMembers.map(member => (<option key={member.id} value={member.id}>{member.name}</option>))}
            </select>
          </div>
          <div>
            <label htmlFor="dueDate" className="block text-sm font-medium text-slate-600 dark:text-slate-300">Due Date & Time</label>
            <input id="dueDate" type="datetime-local" value={dueDate} onChange={(e) => setDueDate(e.target.value)} min={new Date().toISOString().slice(0, 16)} className="mt-1 block w-full px-3 py-2 bg-white dark:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm" required />
          </div>
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-600 dark:text-slate-300">Set Reminders</label>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2">
            {reminderOptions.map(option => (<div key={option} className="flex items-center"><input id={`reminder-${option}`} type="checkbox" checked={selectedReminders.includes(option)} onChange={() => handleReminderChange(option)} className="h-4 w-4 text-indigo-600 border-slate-300 dark:border-slate-600 rounded focus:ring-indigo-500" /><label htmlFor={`reminder-${option}`} className="ml-2 block text-sm text-slate-900 dark:text-slate-200">{option}</label></div>))}
          </div>
        </div>
        {error && <p className="text-sm text-red-500">{error}</p>}
        <div className="flex justify-end"><button type="submit" disabled={isLoading} className="inline-flex items-center justify-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:bg-indigo-300 disabled:cursor-not-allowed">{isLoading ? <LoadingSpinner /> : 'Delegate & Notify'}</button></div>
      </form>
    </section>
  );
};

// --- TaskCard and TaskList Components ---
const BellIcon: React.FC<React.SVGProps<SVGSVGElement>> = (props) => ( <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" {...props}><path strokeLinecap="round" strokeLinejoin="round" d="M14.857 17.082a23.848 23.848 0 005.454-1.31A8.967 8.967 0 0118 9.75v-.7V9A6 6 0 006 9v.75a8.967 8.967 0 01-2.312 6.022c1.733.64 3.56 1.085 5.455 1.31m5.714 0a24.255 24.255 0 01-5.714 0m5.714 0a3 3 0 11-5.714 0" /></svg> );
const statusStyles: { [key in TaskStatus]: { badge: string; text: string; } } = { Pending: { badge: 'bg-amber-100 dark:bg-amber-900/50', text: 'text-amber-600 dark:text-amber-400' }, 'In Progress': { badge: 'bg-blue-100 dark:bg-blue-900/50', text: 'text-blue-600 dark:text-blue-400' }, Completed: { badge: 'bg-green-100 dark:bg-green-900/50', text: 'text-green-600 dark:text-green-400' },};
const TaskCard: React.FC<{ task: Task; onUpdateTask: (taskId: string, updates: { status: TaskStatus; completionNotes?: string }) => void; }> = ({ task, onUpdateTask }) => {
    const [isExpanded, setIsExpanded] = useState(false);
    const [showCompleteForm, setShowCompleteForm] = useState(false);
    const [completionNotes, setCompletionNotes] = useState('');
    const formattedDueDate = task.dueDate ? new Date(task.dueDate).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' }) : 'No due date';
    const formattedCompletedDate = task.completedAt ? new Date(task.completedAt).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' }) : '';
    const handleCompleteSubmit = (e: React.FormEvent) => { e.preventDefault(); onUpdateTask(task.id, { status: 'Completed', completionNotes: completionNotes }); setShowCompleteForm(false); setCompletionNotes(''); };
    return (
        <div className="bg-white dark:bg-slate-800 p-5 rounded-lg shadow-md transition-all duration-300">
            <div className="flex flex-col sm:flex-row justify-between sm:items-center">
                <div className="flex items-center space-x-4"><img src={task.assignee.avatarUrl} alt={task.assignee.name} className="w-12 h-12 rounded-full" /><div><h3 className="text-lg font-semibold text-slate-800 dark:text-slate-100">{task.title}</h3><p className="text-sm text-slate-500 dark:text-slate-400">Assigned to: <span className="font-medium text-slate-600 dark:text-slate-300">{task.assignee.name}</span></p></div></div>
                <div className="mt-4 sm:mt-0 flex flex-col items-start sm:items-end space-y-2"><span className={`px-2 py-1 text-xs font-medium rounded-full ${statusStyles[task.status].badge} ${statusStyles[task.status].text}`}>{task.status}</span><p className="text-sm text-slate-500 dark:text-slate-400">Due: <span className="font-semibold text-red-500">{formattedDueDate}</span></p></div>
            </div>
            <div className="mt-4 border-t border-slate-200 dark:border-slate-700 pt-4">
                <div className="flex justify-between items-center">
                    <button onClick={() => setIsExpanded(!isExpanded)} className="text-sm font-medium text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 dark:hover:text-indigo-200">{isExpanded ? 'Hide Details' : 'Show Details'}</button>
                    <div className="flex items-center space-x-2">{task.status === 'Pending' && ( <button onClick={() => onUpdateTask(task.id, { status: 'In Progress' })} className="px-3 py-1 text-xs font-medium text-white bg-blue-500 hover:bg-blue-600 rounded-md shadow-sm">Start Task</button> )}{task.status === 'In Progress' && ( <button onClick={() => setShowCompleteForm(true)} className="px-3 py-1 text-xs font-medium text-white bg-green-500 hover:bg-green-600 rounded-md shadow-sm">Complete Task</button> )}</div>
                </div>
                {showCompleteForm && (
                    <form onSubmit={handleCompleteSubmit} className="mt-4 p-4 bg-slate-50 dark:bg-slate-700/50 rounded-lg space-y-2 animate-fade-in">
                        <label htmlFor={`notes-${task.id}`} className="block text-sm font-medium text-slate-600 dark:text-slate-300">Completion Notes</label>
                        <textarea id={`notes-${task.id}`} value={completionNotes} onChange={(e) => setCompletionNotes(e.target.value)} rows={2} className="mt-1 block w-full px-3 py-2 bg-white dark:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded-md shadow-sm placeholder-slate-400 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm" placeholder="Add notes about task completion..." required />
                        <div className="flex justify-end space-x-2"><button type="button" onClick={() => setShowCompleteForm(false)} className="px-3 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-600 hover:bg-slate-100 dark:hover:bg-slate-500 border border-slate-300 dark:border-slate-500 rounded-md">Cancel</button><button type="submit" className="px-3 py-1 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-md shadow-sm">Submit</button></div>
                    </form>
                )}
                {isExpanded && (
                    <div className="mt-4 space-y-4 animate-fade-in">
                        {task.description && (<div><h4 className="font-semibold text-slate-700 dark:text-slate-300">Task Description</h4><p className="text-sm text-slate-600 dark:text-slate-400 whitespace-pre-wrap">{task.description}</p></div>)}
                        {task.reminders.length > 0 && (<div><h4 className="font-semibold text-slate-700 dark:text-slate-300 flex items-center"><BellIcon className="w-4 h-4 mr-1.5 text-slate-500" />Reminders</h4><div className="flex flex-wrap gap-2 mt-2">{task.reminders.map(reminder => ( <span key={reminder} className="px-2 py-1 text-xs font-medium text-fuchsia-700 bg-fuchsia-100 dark:text-fuchsia-300 dark:bg-fuchsia-900/50 rounded-full">{reminder}</span> ))}</div></div>)}
                        {task.status === 'Completed' && task.completionNotes && (<div><h4 className="font-semibold text-slate-700 dark:text-slate-300">Completion Notes</h4><p className="text-sm text-slate-600 dark:text-slate-400 whitespace-pre-wrap">{task.completionNotes}</p><p className="text-xs text-slate-400 dark:text-slate-500 mt-1">Completed on: {formattedCompletedDate}</p></div>)}
                        <div>
                            <h4 className="font-semibold text-slate-700 dark:text-slate-300">Generated Notification Content</h4>
                            <div className="mt-2 space-y-3 text-sm">
                                <div className="bg-slate-100 dark:bg-slate-700/50 p-3 rounded-md"><p className="font-medium text-slate-600 dark:text-slate-300">Email Subject:</p><p className="text-slate-800 dark:text-slate-200">{task.notificationContent.emailSubject}</p></div>
                                <div className="bg-slate-100 dark:bg-slate-700/50 p-3 rounded-md"><p className="font-medium text-slate-600 dark:text-slate-300">WhatsApp Message:</p><p className="text-slate-800 dark:text-slate-200 italic">"{task.notificationContent.whatsappMessage}"</p></div>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};
const TaskList: React.FC<{ tasks: Task[]; onUpdateTask: (taskId: string, updates: { status: TaskStatus; completionNotes?: string }) => void; }> = ({ tasks, onUpdateTask }) => (
  <section>
    <h2 className="text-xl font-semibold mb-4 text-slate-700 dark:text-slate-200">Delegated Tasks</h2>
    {tasks.length === 0 ? (<div className="text-center py-10 bg-white dark:bg-slate-800 rounded-lg shadow-md"><p className="text-slate-500 dark:text-slate-400">No tasks delegated yet. Use the form above to assign a task.</p></div>) : (<div className="space-y-4">{tasks.map(task => (<TaskCard key={task.id} task={task} onUpdateTask={onUpdateTask} />))}</div>)}
  </section>
);

// --- Notification Component ---
const SuccessIcon: React.FC<React.SVGProps<SVGSVGElement>> = (props) => (<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" {...props}><path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>);
const ErrorIcon: React.FC<React.SVGProps<SVGSVGElement>> = (props) => (<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" {...props}><path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" /></svg>);
const CloseIcon: React.FC<React.SVGProps<SVGSVGElement>> = (props) => (<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" {...props}><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>);
const Notification: React.FC<{ message: string; type: 'success' | 'error'; onClose: () => void; }> = ({ message, type, onClose }) => {
  const baseClasses = "fixed bottom-5 right-5 flex items-center p-4 rounded-lg shadow-xl text-white max-w-sm z-50";
  const typeClasses = { success: "bg-green-500", error: "bg-red-500" };
  const Icon = type === 'success' ? SuccessIcon : ErrorIcon;
  return (
    <div className={`${baseClasses} ${typeClasses[type]}`} role="alert">
      <div className="flex-shrink-0"><Icon className="w-6 h-6" /></div>
      <div className="ml-3 text-sm font-medium">{message}</div>
      <button onClick={onClose} className="ml-4 -mr-2 p-1.5 rounded-full hover:bg-white/20 focus:outline-none focus:ring-2 focus:ring-white"><span className="sr-only">Close</span><CloseIcon className="w-4 h-4"/></button>
    </div>
  );
};

// --- Dashboard Component ---
const ChartBarIcon: React.FC<React.SVGProps<SVGSVGElement>> = (props) => (<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" {...props}><path strokeLinecap="round" strokeLinejoin="round" d="M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 013 19.875v-6.75zM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V8.625zM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V4.125z" /></svg>);
const StatCard: React.FC<{ title: string; value: number; color: string }> = ({ title, value, color }) => (<div className="bg-white dark:bg-slate-800 p-6 rounded-lg shadow-lg flex-1"><p className="text-sm font-medium text-slate-500 dark:text-slate-400">{title}</p><p className={`text-3xl font-bold mt-1 ${color}`}>{value}</p></div>);
const Dashboard: React.FC<{ tasks: Task[]; teamMembers: TeamMember[]; }> = ({ tasks, teamMembers }) => {
    const totalTasks = tasks.length;
    const pendingTasks = tasks.filter(t => t.status === 'Pending').length;
    const inProgressTasks = tasks.filter(t => t.status === 'In Progress').length;
    const completedTasks = tasks.filter(t => t.status === 'Completed').length;
    return (
        <div className="space-y-8">
            <section><h2 className="text-2xl font-bold mb-4 text-slate-700 dark:text-slate-200 flex items-center"><ChartBarIcon className="w-6 h-6 mr-2 text-indigo-500" />At a Glance</h2><div className="grid grid-cols-2 md:grid-cols-4 gap-4"><StatCard title="Total Tasks" value={totalTasks} color="text-slate-800 dark:text-slate-100" /><StatCard title="Pending" value={pendingTasks} color="text-amber-500" /><StatCard title="In Progress" value={inProgressTasks} color="text-blue-500" /><StatCard title="Completed" value={completedTasks} color="text-green-500" /></div></section>
            <section><h2 className="text-2xl font-bold mb-4 text-slate-700 dark:text-slate-200">Team Performance</h2><div className="bg-white dark:bg-slate-800 p-4 rounded-lg shadow-lg"><div className="space-y-4">{teamMembers.map(member => { const memberTasks = tasks.filter(t => t.assignee.id === member.id); const memberCompletedTasks = memberTasks.filter(t => t.status === 'Completed').length; const completionRate = memberTasks.length > 0 ? Math.round((memberCompletedTasks / memberTasks.length) * 100) : 0; return ( <div key={member.id} className="flex items-center p-3 rounded-md hover:bg-slate-50 dark:hover:bg-slate-700/50"><img src={member.avatarUrl} alt={member.name} className="w-10 h-10 rounded-full mr-4" /><div className="flex-1"><p className="font-semibold text-slate-800 dark:text-slate-200">{member.name}</p><p className="text-sm text-slate-500 dark:text-slate-400">{memberCompletedTasks} of {memberTasks.length} tasks completed</p></div><div className="w-1/3 ml-4"><div className="flex items-center"><div className="w-full bg-slate-200 dark:bg-slate-700 rounded-full h-2.5"><div className="bg-green-500 h-2.5 rounded-full" style={{ width: `${completionRate}%` }}></div></div><span className="text-sm font-medium ml-3 text-slate-600 dark:text-slate-300">{completionRate}%</span></div></div></div> ); })}</div></div></section>
        </div>
    );
};

// --- Team Management Component ---
const UserGroupIcon: React.FC<React.SVGProps<SVGSVGElement>> = (props) => (<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" {...props}><path strokeLinecap="round" strokeLinejoin="round" d="M18 18.72a9.094 9.094 0 003.741-.479 3 3 0 00-4.682-2.72m-7.5-2.962c.51.056 1.02.082 1.5.082a21.21 21.21 0 017.5 0c.51.056 1.02.082 1.5.082m-7.5-2.962a3.375 3.375 0 00-3-3.375m-1.5-3.039a3.375 3.375 0 00-3.375-3H8.25m9.006 11.18c.083.037.168.07.253.102m-1.523-2.43c.27.055.546.084.822.098m-8.5-2.962c.51.056 1.02.082 1.5.082a21.21 21.21 0 017.5 0c.51.056 1.02.082 1.5.082M12 12a3 3 0 100-6 3 3 0 000 6z" /></svg>);
const UserPlusIcon: React.FC<React.SVGProps<SVGSVGElement>> = (props) => (<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" {...props}><path strokeLinecap="round" strokeLinejoin="round" d="M19 7.5v3m0 0v3m0-3h3m-3 0h-3m-2.25-4.125a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zM4 19.235v-.11a6.375 6.375 0 0112.75 0v.109A12.318 12.318 0 0110.374 21c-2.331 0-4.512-.645-6.374-1.766z" /></svg>);
const Modal: React.FC<{ isOpen: boolean; onClose: () => void; children: React.ReactNode; title: string; }> = ({ isOpen, onClose, children, title }) => {
    if (!isOpen) return null;
    return (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
            <div className="bg-white dark:bg-slate-800 rounded-lg shadow-xl p-6 w-full max-w-md">
                <div className="flex justify-between items-center mb-4"><h2 className="text-lg font-bold text-slate-800 dark:text-slate-100">{title}</h2><button onClick={onClose} className="p-1 rounded-full text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700"><CloseIcon className="w-5 h-5" /></button></div>
                {children}
            </div>
        </div>
    );
};
const TeamMemberForm: React.FC<{ member?: TeamMember; onSave: (member: Omit<TeamMember, 'id' | 'avatarUrl'>) => void; onCancel: () => void; }> = ({ member, onSave, onCancel }) => {
    const [formData, setFormData] = useState({ name: member?.name || '', email: member?.email || '', phone: member?.phone || '', designation: member?.designation || '', location: member?.location || '', });
    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => { setFormData({ ...formData, [e.target.name]: e.target.value }); };
    const handleSubmit = (e: React.FormEvent) => { e.preventDefault(); onSave(formData); };
    return (
        <form onSubmit={handleSubmit} className="space-y-4">
            {Object.entries(formData).map(([key, value]) => (<div key={key}><label htmlFor={key} className="block text-sm font-medium text-slate-600 dark:text-slate-300 capitalize">{key.replace(/([A-Z])/g, ' $1')}</label><input type={key === 'email' ? 'email' : 'text'} id={key} name={key} value={value} onChange={handleChange} className="mt-1 block w-full px-3 py-2 bg-white dark:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded-md shadow-sm placeholder-slate-400 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm" required /></div>))}
            <div className="flex justify-end space-x-2 pt-2"><button type="button" onClick={onCancel} className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-600 hover:bg-slate-100 dark:hover:bg-slate-500 border border-slate-300 dark:border-slate-500 rounded-md">Cancel</button><button type="submit" className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-md shadow-sm">Save</button></div>
        </form>
    );
};
const TeamManagement: React.FC<{ teamMembers: TeamMember[]; onAdd: (member: Omit<TeamMember, 'id' | 'avatarUrl'>) => void; onUpdate: (member: TeamMember) => void; onDelete: (memberId: string) => void; }> = ({ teamMembers, onAdd, onUpdate, onDelete }) => {
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingMember, setEditingMember] = useState<TeamMember | undefined>(undefined);
    const openAddModal = () => { setEditingMember(undefined); setIsModalOpen(true); };
    const openEditModal = (member: TeamMember) => { setEditingMember(member); setIsModalOpen(true); };
    const handleSave = (memberData: Omit<TeamMember, 'id' | 'avatarUrl'>) => { if (editingMember) { onUpdate({ ...editingMember, ...memberData }); } else { onAdd(memberData); } setIsModalOpen(false); };
    return (
        <section className="space-y-6">
            <div className="flex justify-between items-center"><h2 className="text-2xl font-bold text-slate-700 dark:text-slate-200 flex items-center"><UserGroupIcon className="w-6 h-6 mr-2 text-indigo-500" />Team Directory</h2><button onClick={openAddModal} className="inline-flex items-center justify-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-indigo-600 hover:bg-indigo-700"><UserPlusIcon className="w-5 h-5 mr-2 -ml-1" />Add Member</button></div>
            <div className="bg-white dark:bg-slate-800 rounded-lg shadow-lg overflow-hidden"><ul className="divide-y divide-slate-200 dark:divide-slate-700">{teamMembers.map(member => ( <li key={member.id} className="p-4 flex flex-col sm:flex-row justify-between sm:items-center hover:bg-slate-50 dark:hover:bg-slate-700/50"><div className="flex items-center space-x-4"><img src={member.avatarUrl} alt={member.name} className="w-12 h-12 rounded-full" /><div><p className="font-bold text-slate-800 dark:text-slate-100">{member.name}</p><p className="text-sm text-slate-500 dark:text-slate-400">{member.designation} - <span className="italic">{member.location}</span></p><p className="text-xs text-slate-400 dark:text-slate-500">{member.email} &bull; {member.phone}</p></div></div><div className="flex items-center space-x-2 mt-4 sm:mt-0"><button onClick={() => openEditModal(member)} className="px-3 py-1 text-xs font-medium text-slate-700 bg-slate-200 hover:bg-slate-300 dark:text-slate-200 dark:bg-slate-600 dark:hover:bg-slate-500 rounded-md">Edit</button><button onClick={() => onDelete(member.id)} className="px-3 py-1 text-xs font-medium text-red-700 bg-red-100 hover:bg-red-200 dark:text-red-200 dark:bg-red-900/50 dark:hover:bg-red-900 rounded-md">Delete</button></div></li> ))}</ul></div>
            <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title={editingMember ? 'Edit Team Member' : 'Add New Member'}><TeamMemberForm member={editingMember} onSave={handleSave} onCancel={() => setIsModalOpen(false)} /></Modal>
        </section>
    );
};

// --- 5. MAIN APP COMPONENT ---
// This is the core component that manages the application's state and logic.

const App: React.FC = () => {
    const [tasks, setTasks] = useState<Task[]>([]);
    const [teamMembers, setTeamMembers] = useState<TeamMember[]>(TEAM_MEMBERS);
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [notification, setNotification] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
    const [view, setView] = useState<AppView>('delegator');

    useEffect(() => {
        if (notification) {
            const timer = setTimeout(() => setNotification(null), 5000);
            return () => clearTimeout(timer);
        }
    }, [notification]);

    const handleAddTask = async (taskData: { title: string; description: string; assigneeId: string; dueDate: string; reminders: ReminderOption[] }) => {
        const assignee = teamMembers.find(member => member.id === taskData.assigneeId);
        if (!assignee) { setNotification({ message: 'Selected assignee not found.', type: 'error' }); return; }
        setIsLoading(true); setNotification(null);
        try {
            const notificationContent = await generateNotificationMessages({ taskTitle: taskData.title, taskDescription: taskData.description, assigneeName: assignee.name, delegatorName: 'Project Manager' });
            // FIX: Use String() for more robust type conversion to prevent potential runtime errors.
            const newTask: Task = { id: String(Date.now()), title: taskData.title, description: taskData.description, assignee, dueDate: taskData.dueDate, reminders: taskData.reminders, status: 'Pending', notificationContent };
            setTasks(prevTasks => [newTask, ...prevTasks]);
            setNotification({ message: `Task delegated to ${assignee.name}! Note: This is a simulation.`, type: 'success' });
        } catch (error: any) {
            console.error('Failed to generate notification or add task:', error);
            setNotification({ message: error.message || 'Failed to delegate task. Please check the console for details.', type: 'error' });
        } finally {
            setIsLoading(false);
        }
    };

    const handleUpdateTask = (taskId: string, updates: { status: TaskStatus; completionNotes?: string }) => {
        setTasks(prevTasks => prevTasks.map(task => task.id === taskId ? { ...task, ...updates, ...(updates.status === 'Completed' && { completedAt: new Date().toISOString() }) } : task));
        setNotification({ message: `Task status has been updated.`, type: 'success' });
    };

    const handleAddMember = (memberData: Omit<TeamMember, 'id' | 'avatarUrl'>) => {
        // FIX: Use String() for more robust type conversion to prevent potential runtime errors.
        const newMember: TeamMember = { ...memberData, id: String(Date.now()), avatarUrl: `https://i.pravatar.cc/150?u=${String(Date.now())}` };
        setTeamMembers(prev => [...prev, newMember]);
        setNotification({ message: `${newMember.name} has been added to the team.`, type: 'success' });
    };

    const handleUpdateMember = (updatedMember: TeamMember) => {
        setTeamMembers(prev => prev.map(m => (m.id === updatedMember.id ? updatedMember : m)));
        setTasks(prevTasks => prevTasks.map(task => task.assignee.id === updatedMember.id ? { ...task, assignee: updatedMember } : task));
        setNotification({ message: `${updatedMember.name}'s profile has been updated.`, type: 'success' });
    };

    const handleDeleteMember = (memberId: string) => {
        const member = teamMembers.find(m => m.id === memberId);
        if (tasks.some(task => task.assignee.id === memberId)) {
            setNotification({ message: `Cannot delete ${member?.name || 'member'}. Please reassign their tasks first.`, type: 'error' });
            return;
        }
        setTeamMembers(prev => prev.filter(m => m.id !== memberId));
        setNotification({ message: `${member?.name || 'Member'} has been removed from the team.`, type: 'success' });
    };
    
    const renderView = () => {
        switch (view) {
            case 'dashboard': return <Dashboard tasks={tasks} teamMembers={teamMembers} />;
            case 'team': return <TeamManagement teamMembers={teamMembers} onAdd={handleAddMember} onUpdate={handleUpdateMember} onDelete={handleDeleteMember} />;
            case 'delegator': default: return (<div className="space-y-12"><TaskForm teamMembers={teamMembers} onAddTask={handleAddTask} isLoading={isLoading} /><TaskList tasks={tasks} onUpdateTask={handleUpdateTask} /></div>);
        }
    };
    
    // Add a component to render when the API key is missing.
    if (!apiKey) {
      return (
        <div className="bg-slate-50 dark:bg-slate-900 min-h-screen flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-800 p-8 rounded-lg shadow-2xl max-w-lg text-center">
            <ErrorIcon className="w-16 h-16 mx-auto text-red-400 mb-4" />
            <h1 className="text-2xl font-bold text-slate-800 dark:text-slate-100 mb-2">Configuration Error</h1>
            <p className="text-slate-600 dark:text-slate-300">
              The Gemini API key is missing. The application cannot connect to the AI service.
            </p>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-4">
              Please ensure you have set the <code>API_KEY</code> environment variable in your deployment settings (e.g., in Vercel or your hosting provider).
            </p>
          </div>
        </div>
      )
    }

    return (
        <div className="min-h-screen font-sans text-slate-800 dark:text-slate-200">
            <Header currentView={view} onViewChange={setView} />
            <main className="container mx-auto p-4 md:p-8 max-w-4xl">{renderView()}</main>
            {notification && (<Notification message={notification.message} type={notification.type} onClose={() => setNotification(null)} />)}
        </div>
    );
};


// --- 6. RENDER THE APP ---
// This code finds the 'root' element in your HTML and renders the React application into it.

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

const root = ReactDOM.createRoot(rootElement);
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
