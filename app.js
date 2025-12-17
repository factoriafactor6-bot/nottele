// ========================================
// Phone Call Notes Application
// ========================================

class CallNotesApp {
    constructor() {
        this.calls = [];
        this.currentFilter = 'all';
        this.searchQuery = '';
        this.editingCallId = null;

        this.init();
    }

    init() {
        this.loadFromStorage();
        this.setupEventListeners();
        this.setDefaultDateTime();
        this.renderCalls();
        this.updateStatistics();
    }

    // ========================================
    // Event Listeners
    // ========================================

    setupEventListeners() {
        // Form submission
        document.getElementById('callForm').addEventListener('submit', (e) => {
            e.preventDefault();
            this.saveCall();
        });

        // Clear button
        document.getElementById('clearBtn').addEventListener('click', () => {
            this.clearForm();
        });

        // Search input
        document.getElementById('searchInput').addEventListener('input', (e) => {
            this.searchQuery = e.target.value.toLowerCase();
            this.renderCalls();
        });

        // Filter buttons
        document.querySelectorAll('.filter-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
                e.target.classList.add('active');
                this.currentFilter = e.target.dataset.filter;
                this.renderCalls();
            });
        });

        // Export buttons
        document.getElementById('exportCsvBtn').addEventListener('click', () => {
            this.exportToCSV();
        });

        document.getElementById('exportJsonBtn').addEventListener('click', () => {
            this.exportToJSON();
        });

        // Keyboard shortcuts
        document.addEventListener('keydown', (e) => {
            // Ctrl/Cmd + S to save
            if ((e.ctrlKey || e.metaKey) && e.key === 's') {
                e.preventDefault();
                document.getElementById('callForm').dispatchEvent(new Event('submit'));
            }
            // Ctrl/Cmd + K to focus search
            if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
                e.preventDefault();
                document.getElementById('searchInput').focus();
            }
        });
    }

    // ========================================
    // Data Management
    // ========================================

    saveCall() {
        const formData = {
            id: this.editingCallId || Date.now(),
            contactName: document.getElementById('contactName').value.trim(),
            phoneNumber: document.getElementById('phoneNumber').value.trim(),
            date: document.getElementById('callDate').value,
            time: document.getElementById('callTime').value,
            type: document.getElementById('callType').value,
            duration: parseInt(document.getElementById('duration').value) || 0,
            notes: document.getElementById('notes').value.trim(),
            tags: this.parseTags(document.getElementById('tags').value),
            timestamp: this.editingCallId ?
                this.calls.find(c => c.id === this.editingCallId).timestamp :
                new Date().toISOString()
        };

        if (this.editingCallId) {
            // Update existing call
            const index = this.calls.findIndex(c => c.id === this.editingCallId);
            this.calls[index] = formData;
            this.editingCallId = null;
        } else {
            // Add new call
            this.calls.unshift(formData);
        }

        this.saveToStorage();
        this.renderCalls();
        this.updateStatistics();
        this.clearForm();
        this.showNotification('✅ Llamada guardada correctamente');
    }

    deleteCall(id) {
        if (confirm('¿Estás seguro de que deseas eliminar esta llamada?')) {
            this.calls = this.calls.filter(call => call.id !== id);
            this.saveToStorage();
            this.renderCalls();
            this.updateStatistics();
            this.showNotification('🗑️ Llamada eliminada');
        }
    }

    editCall(id) {
        const call = this.calls.find(c => c.id === id);
        if (!call) return;

        this.editingCallId = id;

        document.getElementById('contactName').value = call.contactName;
        document.getElementById('phoneNumber').value = call.phoneNumber;
        document.getElementById('callDate').value = call.date;
        document.getElementById('callTime').value = call.time;
        document.getElementById('callType').value = call.type;
        document.getElementById('duration').value = call.duration;
        document.getElementById('notes').value = call.notes;
        document.getElementById('tags').value = call.tags.join(', ');

        // Scroll to form
        window.scrollTo({ top: 0, behavior: 'smooth' });
        document.getElementById('contactName').focus();
    }

    // ========================================
    // Rendering
    // ========================================

    renderCalls() {
        const callList = document.getElementById('callList');
        const emptyState = document.getElementById('emptyState');

        const filteredCalls = this.getFilteredCalls();

        if (filteredCalls.length === 0) {
            callList.innerHTML = '';
            emptyState.classList.remove('hidden');
            return;
        }

        emptyState.classList.add('hidden');

        callList.innerHTML = filteredCalls.map(call => this.createCallHTML(call)).join('');

        // Add event listeners to action buttons
        filteredCalls.forEach(call => {
            const editBtn = document.querySelector(`[data-edit-id="${call.id}"]`);
            const deleteBtn = document.querySelector(`[data-delete-id="${call.id}"]`);

            if (editBtn) {
                editBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    this.editCall(call.id);
                });
            }

            if (deleteBtn) {
                deleteBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    this.deleteCall(call.id);
                });
            }
        });
    }

    createCallHTML(call) {
        const typeIcons = {
            incoming: '📥',
            outgoing: '📤',
            missed: '❌'
        };

        const typeLabels = {
            incoming: 'Entrante',
            outgoing: 'Saliente',
            missed: 'Perdida'
        };

        const formattedDate = this.formatDate(call.date);
        const durationText = call.duration > 0 ? `${call.duration} min` : 'Sin duración';

        return `
            <div class="call-item">
                <div class="call-item-header">
                    <div>
                        <div class="call-contact">${this.escapeHtml(call.contactName)}</div>
                        <div class="call-number">${this.escapeHtml(call.phoneNumber)}</div>
                    </div>
                    <span class="badge badge-${call.type}">
                        ${typeIcons[call.type]} ${typeLabels[call.type]}
                    </span>
                </div>
                
                <div class="call-meta">
                    <span class="call-meta-item">
                        📅 ${formattedDate}
                    </span>
                    <span class="call-meta-item">
                        🕐 ${call.time}
                    </span>
                    <span class="call-meta-item">
                        ⏱️ ${durationText}
                    </span>
                </div>

                ${call.notes ? `
                    <div class="call-notes">
                        ${this.escapeHtml(call.notes)}
                    </div>
                ` : ''}

                ${call.tags.length > 0 ? `
                    <div class="call-tags">
                        ${call.tags.map(tag => `<span class="tag">${this.escapeHtml(tag)}</span>`).join('')}
                    </div>
                ` : ''}

                <div class="call-actions">
                    <button class="btn btn-secondary btn-sm" data-edit-id="${call.id}">
                        ✏️ Editar
                    </button>
                    <button class="btn btn-danger btn-sm" data-delete-id="${call.id}">
                        🗑️ Eliminar
                    </button>
                </div>
            </div>
        `;
    }

    updateStatistics() {
        const total = this.calls.length;
        const incoming = this.calls.filter(c => c.type === 'incoming').length;
        const outgoing = this.calls.filter(c => c.type === 'outgoing').length;
        const missed = this.calls.filter(c => c.type === 'missed').length;

        document.getElementById('totalCalls').textContent = total;
        document.getElementById('totalIncoming').textContent = incoming;
        document.getElementById('totalOutgoing').textContent = outgoing;
        document.getElementById('totalMissed').textContent = missed;
    }

    // ========================================
    // Filtering & Search
    // ========================================

    getFilteredCalls() {
        return this.calls.filter(call => {
            // Filter by type
            const matchesFilter = this.currentFilter === 'all' || call.type === this.currentFilter;

            // Filter by search query
            const matchesSearch = !this.searchQuery ||
                call.contactName.toLowerCase().includes(this.searchQuery) ||
                call.phoneNumber.toLowerCase().includes(this.searchQuery) ||
                call.notes.toLowerCase().includes(this.searchQuery) ||
                call.tags.some(tag => tag.toLowerCase().includes(this.searchQuery));

            return matchesFilter && matchesSearch;
        });
    }

    // ========================================
    // Export Functions
    // ========================================

    exportToCSV() {
        if (this.calls.length === 0) {
            this.showNotification('⚠️ No hay llamadas para exportar');
            return;
        }

        const headers = ['Contacto', 'Teléfono', 'Fecha', 'Hora', 'Tipo', 'Duración (min)', 'Notas', 'Etiquetas'];
        const rows = this.calls.map(call => [
            call.contactName,
            call.phoneNumber,
            call.date,
            call.time,
            call.type,
            call.duration,
            call.notes,
            call.tags.join('; ')
        ]);

        const csvContent = [
            headers.join(','),
            ...rows.map(row => row.map(cell => `"${cell}"`).join(','))
        ].join('\n');

        this.downloadFile(csvContent, 'llamadas.csv', 'text/csv');
        this.showNotification('📊 CSV exportado correctamente');
    }

    exportToJSON() {
        if (this.calls.length === 0) {
            this.showNotification('⚠️ No hay llamadas para exportar');
            return;
        }

        const jsonContent = JSON.stringify(this.calls, null, 2);
        this.downloadFile(jsonContent, 'llamadas.json', 'application/json');
        this.showNotification('📄 JSON exportado correctamente');
    }

    downloadFile(content, filename, mimeType) {
        const blob = new Blob([content], { type: mimeType });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    }

    // ========================================
    // Storage
    // ========================================

    saveToStorage() {
        try {
            localStorage.setItem('callNotes', JSON.stringify(this.calls));
        } catch (error) {
            console.error('Error saving to localStorage:', error);
            this.showNotification('⚠️ Error al guardar los datos');
        }
    }

    loadFromStorage() {
        try {
            const stored = localStorage.getItem('callNotes');
            if (stored) {
                this.calls = JSON.parse(stored);
            }
        } catch (error) {
            console.error('Error loading from localStorage:', error);
            this.calls = [];
        }
    }

    // ========================================
    // Utility Functions
    // ========================================

    setDefaultDateTime() {
        const now = new Date();
        const dateStr = now.toISOString().split('T')[0];
        const timeStr = now.toTimeString().slice(0, 5);

        document.getElementById('callDate').value = dateStr;
        document.getElementById('callTime').value = timeStr;
    }

    clearForm() {
        document.getElementById('callForm').reset();
        this.setDefaultDateTime();
        this.editingCallId = null;
        document.getElementById('contactName').focus();
    }

    parseTags(tagsString) {
        return tagsString
            .split(',')
            .map(tag => tag.trim())
            .filter(tag => tag.length > 0);
    }

    formatDate(dateString) {
        const date = new Date(dateString + 'T00:00:00');
        const options = { year: 'numeric', month: 'long', day: 'numeric' };
        return date.toLocaleDateString('es-ES', options);
    }

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    showNotification(message) {
        // Simple notification system
        const notification = document.createElement('div');
        notification.textContent = message;
        notification.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            background: var(--glass-bg);
            backdrop-filter: blur(10px);
            color: var(--color-text-primary);
            padding: 1rem 1.5rem;
            border-radius: var(--radius-lg);
            border: 1px solid var(--glass-border);
            box-shadow: var(--glass-shadow);
            z-index: 1000;
            animation: slideInRight 0.3s ease-out;
        `;

        document.body.appendChild(notification);

        setTimeout(() => {
            notification.style.animation = 'fadeOut 0.3s ease-out';
            setTimeout(() => {
                document.body.removeChild(notification);
            }, 300);
        }, 3000);
    }
}

// ========================================
// Initialize Application
// ========================================

document.addEventListener('DOMContentLoaded', () => {
    new CallNotesApp();
});
