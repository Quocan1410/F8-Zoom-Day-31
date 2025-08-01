// DOM Helper Functions
const $ = document.querySelector.bind(document);
const $$ = document.querySelectorAll.bind(document);

// DOM Elements
const addBtn = $("#addBtn");
const taskModal = $("#taskModal");
const modalClose = $("#modalClose");
const btnCancel = $("#btnCancel");
const todoForm = $("#todoForm");
const titleInput = $("#taskTitle");
const modalTitle = $("#modalTitle");
const btnSubmit = $("#btnSubmit");
const searchInput = $("#searchInput");
const tabButtons = $$(".tab-button");
const todoList = $("#todoList");

// State Management
let todoTasks = [];
let currentTab = "active";
let editingIndex = -1;

// JSON Server URL
const dbLink = "http://localhost:3000/tasks";

// XSS Protection Function
function escapeHTML(str) {
    if (!str) return "";
    const div = document.createElement("div");
    div.textContent = str;
    return div.innerHTML;
}

// Toast Message System
class ToastManager {
    constructor() {
        this.container = $("#toastContainer");
    }

    show(message, type = "success") {
        const toast = document.createElement("div");
        toast.className = `toast toast-${type}`;

        const icon = this.getIcon(type);
        toast.innerHTML = `
            <div class="toast-content">
                <i class="fa-solid ${icon} toast-icon"></i>
                <span class="toast-message">${escapeHTML(message)}</span>
            </div>
            <button class="toast-close">
                <i class="fa-solid fa-xmark"></i>
            </button>
        `;

        this.container.appendChild(toast);

        // Auto remove after 3 seconds
        const autoRemove = setTimeout(() => this.remove(toast), 3000);

        // Manual close
        const closeBtn = toast.querySelector(".toast-close");
        closeBtn.addEventListener("click", () => {
            clearTimeout(autoRemove);
            this.remove(toast);
        });

        // Animate in
        requestAnimationFrame(() => {
            toast.classList.add("show");
        });
    }

    getIcon(type) {
        const icons = {
            success: "fa-check-circle",
            error: "fa-exclamation-circle",
            warning: "fa-exclamation-triangle",
            info: "fa-info-circle",
        };
        return icons[type] || icons.success;
    }

    remove(toast) {
        toast.classList.add("hide");
        setTimeout(() => {
            if (toast.parentNode) {
                toast.parentNode.removeChild(toast);
            }
        }, 300);
    }
}

const toast = new ToastManager();

// Get all tasks from JSON Server
function loadTasks() {
    fetch(dbLink)
        .then((response) => response.json())
        .then((tasks) => {
            todoTasks = tasks;
            renderTasks();
        })
        .catch((error) => {
            toast.show("Failed to load tasks", "error");
        });
}

// Save new task to JSON Server
function saveTask(taskData) {
    fetch(dbLink, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(taskData),
    })
        .then((response) => response.json())
        .then(() => {
            loadTasks(); // Reload tasks after saving
            toast.show("Task created successfully!", "success");
        })
        .catch((error) => {
            toast.show("Failed to create task", "error");
        });
}

// Update existing task in JSON Server
function updateTask(id, taskData) {
    fetch(dbLink + "/" + id, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(taskData),
    })
        .then((response) => response.json())
        .then(() => {
            loadTasks(); // Reload tasks after updating
            toast.show("Task updated successfully!", "success");
        })
        .catch((error) => {
            toast.show("Failed to update task", "error");
        });
}

// Delete task from JSON Server
function deleteTask(id) {
    if (confirm("Are you sure you want to delete this task?")) {
        fetch(dbLink + "/" + id, {
            method: "DELETE",
        })
            .then(() => {
                loadTasks(); // Reload tasks after deleting
                toast.show("Task deleted successfully!", "success");
            })
            .catch((error) => {
                toast.show("Failed to delete task", "error");
            });
    }
}

// Toggle task completion status
function toggleTaskComplete(id) {
    const task = todoTasks.find((t) => t.id == id);
    if (task) {
        const updatedTask = {
            ...task,
            isCompleted: !task.isCompleted,
        };

        fetch(dbLink + "/" + id, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(updatedTask),
        })
            .then((response) => response.json())
            .then(() => {
                loadTasks(); // Reload tasks after toggling
                const message = updatedTask.isCompleted ? "Task marked as completed!" : "Task marked as active!";
                toast.show(message, "success");
            })
            .catch((error) => {
                toast.show("Failed to update task", "error");
            });
    }
}

// Modal Management
class ModalManager {
    static open() {
        taskModal.classList.add("show");
        setTimeout(() => titleInput.focus(), 100);
    }

    static close() {
        taskModal.classList.remove("show");
        todoForm.reset();
        editingIndex = -1;
        modalTitle.textContent = "Add New Task";
        btnSubmit.textContent = "Create Task";

        // Clear any duplicate warnings
        const titleGroup = titleInput.closest(".form-group");
        const existingWarning = titleGroup.querySelector(".duplicate-warning");
        if (existingWarning) {
            existingWarning.remove();
        }
        titleInput.classList.remove("duplicate-error");
    }

    static openForEdit(index) {
        editingIndex = index;
        const task = todoTasks[index];

        modalTitle.textContent = "Edit Task";
        btnSubmit.textContent = "Update Task";

        // Populate form with task data
        titleInput.value = task.title || "";
        $("#taskDescription").value = task.description || "";
        $("#taskCategory").value = task.category || "";
        $("#taskPriority").value = task.priority || "medium";
        $("#startTime").value = task.startTime || "";
        $("#endTime").value = task.endTime || "";
        $("#taskDate").value = task.dueDate || "";
        $("#taskColor").value = task.color || "blue";

        this.open();
    }
}

// Check for duplicate title
function checkDuplicateTitle(title, excludeIndex = -1) {
    const trimmedTitle = title.trim().toLowerCase();
    return todoTasks.some((task, index) => {
        return index !== excludeIndex && task.title.trim().toLowerCase() === trimmedTitle;
    });
}

// Render Functions
function createTaskElement(task, index) {
    const taskCard = document.createElement("div");
    taskCard.className = `task-card ${task.color || "blue"} ${task.isCompleted ? "completed" : ""}`;
    taskCard.dataset.index = index;

    // Create task header
    const taskHeader = document.createElement("div");
    taskHeader.className = "task-header";

    const taskTitle = document.createElement("h3");
    taskTitle.className = "task-title";
    taskTitle.textContent = task.title || "Untitled Task";

    const taskMenu = document.createElement("button");
    taskMenu.className = "task-menu";
    taskMenu.innerHTML = '<i class="fa-solid fa-ellipsis fa-icon"></i>';

    // Create dropdown menu
    const dropdownMenu = document.createElement("div");
    dropdownMenu.className = "dropdown-menu";
    dropdownMenu.id = `dropdown-${index}`;

    const editItem = document.createElement("div");
    editItem.className = "dropdown-item";
    editItem.innerHTML = '<i class="fa-solid fa-pen-to-square fa-icon"></i> Edit';
    editItem.addEventListener("click", () => {
        ModalManager.openForEdit(index);
        closeAllDropdowns();
    });

    const completeItem = document.createElement("div");
    completeItem.className = "dropdown-item complete";
    completeItem.innerHTML = `<i class="fa-solid fa-check fa-icon"></i> ${task.isCompleted ? "Mark as Active" : "Mark as Complete"}`;
    completeItem.addEventListener("click", () => {
        toggleTaskComplete(task.id);
        closeAllDropdowns();
    });

    const deleteItem = document.createElement("div");
    deleteItem.className = "dropdown-item delete";
    deleteItem.innerHTML = '<i class="fa-solid fa-trash fa-icon"></i> Delete';
    deleteItem.addEventListener("click", () => {
        deleteTask(task.id);
        closeAllDropdowns();
    });

    dropdownMenu.appendChild(editItem);
    dropdownMenu.appendChild(completeItem);
    dropdownMenu.appendChild(deleteItem);

    taskMenu.appendChild(dropdownMenu);
    taskMenu.addEventListener("click", (e) => toggleDropdown(e, index));

    taskHeader.appendChild(taskTitle);
    taskHeader.appendChild(taskMenu);
    taskCard.appendChild(taskHeader);

    // Add description if exists
    if (task.description) {
        const taskDesc = document.createElement("p");
        taskDesc.className = "task-description";
        taskDesc.textContent = task.description;
        taskCard.appendChild(taskDesc);
    }

    // Add time and category if exists
    if ((task.startTime && task.endTime) || task.category) {
        const taskMeta = document.createElement("div");
        taskMeta.className = "task-meta";

        // Add time first (more important)
        if (task.startTime && task.endTime) {
            const taskTime = document.createElement("div");
            taskTime.className = "task-time";
            taskTime.textContent = `${task.startTime} - ${task.endTime}`;
            taskMeta.appendChild(taskTime);
        }

        // Add category after time
        if (task.category) {
            const categoryBadge = document.createElement("div");
            categoryBadge.className = "task-category";
            categoryBadge.textContent = task.category;
            taskMeta.appendChild(categoryBadge);
        }

        taskCard.appendChild(taskMeta);
    }

    // Add completed badge for completed tasks
    if (task.isCompleted) {
        const completedBadge = document.createElement("div");
        completedBadge.className = "task-completed-badge";
        completedBadge.textContent = "Completed";
        taskCard.appendChild(completedBadge);
    }

    return taskCard;
}

function renderTasks() {
    const searchTerm = searchInput.value.toLowerCase().trim();

    let filteredTasks = todoTasks.filter((task) => {
        const matchesSearch =
            !searchTerm ||
            task.title.toLowerCase().includes(searchTerm) ||
            (task.description && task.description.toLowerCase().includes(searchTerm)) ||
            (task.category && task.category.toLowerCase().includes(searchTerm));

        const matchesTab = currentTab === "active" ? !task.isCompleted : task.isCompleted;

        return matchesSearch && matchesTab;
    });

    todoList.innerHTML = "";

    if (filteredTasks.length === 0) {
        const emptyMessage = document.createElement("p");
        emptyMessage.className = "empty-message";
        emptyMessage.textContent = searchTerm
            ? "No tasks found matching your search."
            : currentTab === "active"
            ? "No active tasks yet."
            : "No completed tasks yet.";
        todoList.appendChild(emptyMessage);
        return;
    }

    filteredTasks.forEach((task, displayIndex) => {
        const originalIndex = todoTasks.indexOf(task);
        const taskElement = createTaskElement(task, originalIndex);
        todoList.appendChild(taskElement);
    });
}

// Event Handlers
function toggleDropdown(event, index) {
    event.stopPropagation();
    const dropdown = $(`#dropdown-${index}`);
    const allDropdowns = $$(".dropdown-menu");

    // Close all other dropdowns
    allDropdowns.forEach((menu) => {
        if (menu !== dropdown) {
            menu.classList.remove("show");
        }
    });

    // Toggle current dropdown
    dropdown.classList.toggle("show");
}

function closeAllDropdowns() {
    $$(".dropdown-menu").forEach((menu) => {
        menu.classList.remove("show");
    });
}

function handleTabSwitch(event) {
    if (!event.target.classList.contains("tab-button")) return;

    // Update active tab
    tabButtons.forEach((btn) => btn.classList.remove("active"));
    event.target.classList.add("active");

    currentTab = event.target.dataset.tab;
    renderTasks();
}

// Event Listeners
addBtn.addEventListener("click", ModalManager.open);
modalClose.addEventListener("click", ModalManager.close);
btnCancel.addEventListener("click", ModalManager.close);

// Close modal when clicking overlay
taskModal.addEventListener("click", (e) => {
    if (e.target === taskModal) {
        ModalManager.close();
    }
});

// Form submission
todoForm.addEventListener("submit", (e) => {
    e.preventDefault();

    const formData = new FormData(todoForm);
    const taskData = Object.fromEntries(formData);

    // Validate required fields
    if (!taskData.title.trim()) {
        toast.show("Task title is required!", "error");
        titleInput.focus();
        return;
    }

    // Check for duplicate title
    const isDuplicate = checkDuplicateTitle(taskData.title, editingIndex);
    if (isDuplicate) {
        const action = editingIndex >= 0 ? "updating" : "creating";
        toast.show(`A task with this title already exists! Please choose a different title when ${action} the task.`, "warning");
        titleInput.focus();
        titleInput.select();
        return;
    }

    // Validate time logic
    if (taskData.startTime && taskData.endTime) {
        if (taskData.startTime >= taskData.endTime) {
            toast.show("End time must be after start time!", "error");
            $("#endTime").focus();
            return;
        }
    }

    if (editingIndex >= 0) {
        // Update existing task
        const existingTask = todoTasks[editingIndex];
        const updatedTask = {
            ...existingTask,
            ...taskData,
        };
        updateTask(existingTask.id, updatedTask);
    } else {
        // Create new task
        const newTask = {
            ...taskData,
            isCompleted: false,
            id: Date.now() + Math.random(), // Simple ID generation
            createdAt: new Date().toISOString(),
        };
        saveTask(newTask);
    }

    ModalManager.close();
});

// Real-time title validation
titleInput.addEventListener("input", () => {
    const title = titleInput.value.trim();
    const titleGroup = titleInput.closest(".form-group");
    let existingWarning = titleGroup.querySelector(".duplicate-warning");

    // Remove existing warning
    if (existingWarning) {
        existingWarning.remove();
    }

    // Remove error styling
    titleInput.classList.remove("duplicate-error");

    if (title && checkDuplicateTitle(title, editingIndex)) {
        // Add error styling
        titleInput.classList.add("duplicate-error");

        // Add warning message
        const warningDiv = document.createElement("div");
        warningDiv.className = "duplicate-warning";
        warningDiv.innerHTML = `
            <i class="fa-solid fa-exclamation-triangle"></i>
            A task with this title already exists
        `;
        titleGroup.appendChild(warningDiv);
    }
});

// Search functionality
searchInput.addEventListener("input", () => {
    renderTasks();
});

// Tab switching
$(".tab-list").addEventListener("click", handleTabSwitch);

// Close dropdowns when clicking outside
document.addEventListener("click", closeAllDropdowns);

// Keyboard shortcuts
document.addEventListener("keydown", (e) => {
    // ESC to close modal
    if (e.key === "Escape" && taskModal.classList.contains("show")) {
        ModalManager.close();
    }

    // Ctrl/Cmd + N to add new task
    if ((e.ctrlKey || e.metaKey) && e.key === "n") {
        e.preventDefault();
        ModalManager.open();
    }
});

// Initialize app
document.addEventListener("DOMContentLoaded", () => {
    loadTasks(); // Load tasks from JSON Server
    toast.show("Welcome to F8 Todo App!", "info");
});
