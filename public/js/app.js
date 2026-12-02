const studentForm = document.querySelector('#student-form');
const studentDialog = document.querySelector('#student-dialog');
const studentList = document.querySelector('#student-list');
const recentList = document.querySelector('#recent-list');
const directoryCount = document.querySelector('#directory-count');
const paginationSummary = document.querySelector('#pagination-summary');
const pageIndicator = document.querySelector('#page-indicator');
const previousPageButton = document.querySelector('#previous-page');
const nextPageButton = document.querySelector('#next-page');
const searchInput = document.querySelector('#search-input');
const departmentFilter = document.querySelector('#department-filter');
const courseFilter = document.querySelector('#course-filter');
const statusFilter = document.querySelector('#status-filter');
const yearFilter = document.querySelector('#year-filter');
const sortFilter = document.querySelector('#sort-filter');
const formMessage = document.querySelector('#form-message');
const saveButton = document.querySelector('#save-student');

const state = {
  page: 1,
  limit: 10,
  total: 0,
  totalPages: 1,
  students: [],
  searchTimer: null
};

async function request(url, options = {}) {
  let response;
  try {
    response = await fetch(url, {
      ...options,
      headers: {
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...options.headers
      }
    });
  } catch {
    throw new Error('Cannot reach the API. Start the Express server and open the app at http://localhost:3000.');
  }

  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new Error('The API returned a web page instead of JSON. Open the app through Express at http://localhost:3000, not Live Server or a file URL.');
  }

  const result = await response.json();

  if (!response.ok) {
    const fieldErrors = result.errors
      ? Object.values(result.errors).join(' ')
      : '';
    throw new Error(fieldErrors || result.message || 'The request could not be completed.');
  }

  return result;
}

function setText(selector, value) {
  document.querySelector(selector).textContent = value;
}

function makeElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function studentInitials(name = '') {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0))
    .join('') || '?';
}

function formatStatus(status = 'Active') {
  return status.toLowerCase().replace(/\s+/g, '-');
}

function createStatusBadge(status = 'Active') {
  return makeElement('span', `status-badge status-${formatStatus(status)}`, status);
}

function createStudentIdentity(student) {
  const wrapper = makeElement('div', 'student-cell');
  wrapper.append(makeElement('span', 'student-avatar', studentInitials(student.name)));
  const identity = makeElement('span', 'student-identity');
  identity.append(
    makeElement('strong', '', student.name || 'Unnamed student'),
    makeElement('small', '', student.email || 'No email')
  );
  wrapper.append(identity);
  return wrapper;
}

function setSelectOptions(select, values) {
  const selected = select.value;
  while (select.options.length > 1) select.remove(1);
  for (const value of values) {
    const option = document.createElement('option');
    option.value = value;
    option.textContent = value;
    select.append(option);
  }
  select.value = values.includes(selected) ? selected : '';
}

function renderDepartments(departments) {
  const chart = document.querySelector('#department-chart');
  chart.replaceChildren();

  if (!departments.length) {
    chart.append(makeElement('p', 'muted-message', 'No department records yet.'));
    return;
  }

  const maxCount = Math.max(...departments.map((department) => department.count), 1);
  for (const department of departments) {
    const item = makeElement('div', 'department-item');
    const label = makeElement('div', 'department-label');
    label.append(
      makeElement('strong', '', department.name),
      makeElement('span', '', `${department.count} ${department.count === 1 ? 'student' : 'students'}`)
    );
    const track = makeElement('div', 'bar-track');
    const fill = makeElement('div', 'bar-fill');
    fill.style.width = `${Math.max(4, Math.round((department.count / maxCount) * 100))}%`;
    track.append(fill);
    item.append(label, track);
    chart.append(item);
  }
}

function renderRecentStudents(students) {
  recentList.replaceChildren();
  if (!students.length) {
    const row = makeElement('tr');
    const cell = makeElement('td', 'empty-state', 'No students have been registered yet.');
    cell.colSpan = 3;
    row.append(cell);
    recentList.append(row);
    return;
  }

  for (const student of students) {
    const row = makeElement('tr');
    const studentCell = makeElement('td');
    studentCell.append(createStudentIdentity(student));
    const departmentCell = makeElement('td', '', student.department || '—');
    const statusCell = makeElement('td');
    statusCell.append(createStatusBadge(student.status));
    row.append(studentCell, departmentCell, statusCell);
    recentList.append(row);
  }
}

async function loadDashboard() {
  const error = document.querySelector('#dashboard-error');
  error.textContent = '';
  try {
    const stats = await request('/api/students/stats');
    setText('#stat-total', stats.totalStudents.toLocaleString());
    setText('#stat-active', stats.activeStudents.toLocaleString());
    setText('#stat-new', stats.newThisMonth.toLocaleString());
    setText('#stat-departments', stats.departmentCount.toLocaleString());
    renderDepartments(stats.departments);
    renderRecentStudents(stats.recentStudents);
    setSelectOptions(departmentFilter, stats.departmentOptions);
    setSelectOptions(courseFilter, stats.courseOptions);
  } catch (requestError) {
    error.textContent = requestError.message;
    renderDepartments([]);
    renderRecentStudents([]);
  }
}

function createDirectoryRow(student) {
  const row = makeElement('tr');
  const identityCell = makeElement('td');
  identityCell.append(createStudentIdentity(student));

  const idCell = makeElement('td', '', student.studentId || '—');
  const programmeCell = makeElement('td');
  const programme = makeElement('div', 'department-course');
  programme.append(
    makeElement('strong', '', student.department || '—'),
    makeElement('small', '', student.course || '—')
  );
  programmeCell.append(programme);

  const yearCell = makeElement('td', '', student.year ? `Year ${student.year}` : '—');
  const statusCell = makeElement('td');
  statusCell.append(createStatusBadge(student.status));

  const actionsCell = makeElement('td');
  const actions = makeElement('div', 'row-actions');
  const editButton = makeElement('button', 'action-button');
  editButton.type = 'button';
  editButton.setAttribute('aria-label', `Edit ${student.name}`);
  editButton.title = 'Edit student';
  editButton.dataset.action = 'edit';
  editButton.dataset.id = student._id;
  const editIcon = makeElement('i', 'fa-regular fa-pen-to-square');
  editIcon.setAttribute('aria-hidden', 'true');
  editButton.append(editIcon);

  const deleteButton = makeElement('button', 'action-button delete');
  deleteButton.type = 'button';
  deleteButton.setAttribute('aria-label', `Delete ${student.name}`);
  deleteButton.title = 'Delete student';
  deleteButton.dataset.action = 'delete';
  deleteButton.dataset.id = student._id;
  const deleteIcon = makeElement('i', 'fa-regular fa-trash-can');
  deleteIcon.setAttribute('aria-hidden', 'true');
  deleteButton.append(deleteIcon);
  actions.append(editButton, deleteButton);
  actionsCell.append(actions);

  row.append(identityCell, idCell, programmeCell, yearCell, statusCell, actionsCell);
  return row;
}

function renderStudentList() {
  studentList.replaceChildren();
  if (!state.students.length) {
    const row = makeElement('tr');
    const message = state.total === 0
      ? 'No matching students. Try changing your search or filters.'
      : 'No students found on this page.';
    const cell = makeElement('td', 'empty-state', message);
    cell.colSpan = 6;
    row.append(cell);
    studentList.append(row);
    return;
  }

  for (const student of state.students) {
    studentList.append(createDirectoryRow(student));
  }
}

function updatePagination() {
  const start = state.total ? ((state.page - 1) * state.limit) + 1 : 0;
  const end = Math.min(state.page * state.limit, state.total);
  directoryCount.textContent = `${state.total.toLocaleString()} ${state.total === 1 ? 'student' : 'students'} found`;
  paginationSummary.textContent = `Showing ${start}–${end} of ${state.total.toLocaleString()}`;
  pageIndicator.textContent = `Page ${state.page} of ${state.totalPages}`;
  previousPageButton.disabled = state.page <= 1;
  nextPageButton.disabled = state.page >= state.totalPages;
}

async function loadStudents() {
  const error = document.querySelector('#directory-error');
  error.textContent = '';
  directoryCount.textContent = 'Loading students...';

  const params = new URLSearchParams({
    page: String(state.page),
    limit: String(state.limit)
  });
  if (searchInput.value.trim()) params.set('search', searchInput.value.trim());
  if (departmentFilter.value) params.set('department', departmentFilter.value);
  if (courseFilter.value) params.set('course', courseFilter.value);
  if (statusFilter.value) params.set('status', statusFilter.value);
  if (yearFilter.value) params.set('year', yearFilter.value);

  const [sortBy, sortOrder] = sortFilter.value.split('-');
  params.set('sortBy', sortBy);
  params.set('sortOrder', sortOrder);

  try {
    const result = await request(`/api/students?${params.toString()}`);
    state.students = result.students;
    state.total = result.pagination.total;
    state.page = result.pagination.page;
    state.totalPages = result.pagination.totalPages;
    renderStudentList();
    updatePagination();
  } catch (requestError) {
    state.students = [];
    state.total = 0;
    state.totalPages = 1;
    renderStudentList();
    updatePagination();
    error.textContent = requestError.message;
  }
}

function setView(viewName) {
  const view = viewName === 'students' ? 'students' : 'overview';
  document.querySelectorAll('.view').forEach((section) => {
    section.classList.toggle('is-visible', section.id === `${view}-view`);
  });
  document.querySelectorAll('.nav-item').forEach((button) => {
    const active = button.dataset.view === view;
    button.classList.toggle('is-active', active);
    if (active) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  });
  setText('#breadcrumb-current', view === 'students' ? 'Students' : 'Overview');
  if (view === 'students') loadStudents();
  document.querySelector('#sidebar').classList.remove('is-open');
  document.querySelector('#menu-button').setAttribute('aria-expanded', 'false');
}

function openStudentDialog(student) {
  studentForm.reset();
  formMessage.textContent = '';
  studentForm.dataset.id = student ? student._id : '';
  setText('#dialog-title', student ? 'Edit student details' : 'Register a student');
  const saveIcon = makeElement('i', 'fa-solid fa-check');
  saveIcon.setAttribute('aria-hidden', 'true');
  saveButton.replaceChildren(
    saveIcon,
    document.createTextNode(student ? ' Save changes' : ' Save student')
  );

  if (student) {
    for (const field of ['studentId', 'name', 'email', 'phone', 'department', 'course', 'year', 'status']) {
      studentForm.elements[field].value = student[field] ?? (field === 'status' ? 'Active' : '');
    }
  }
  studentDialog.showModal();
  studentForm.elements.studentId.focus();
}

function closeStudentDialog() {
  studentDialog.close();
}

function showFormError(error) {
  formMessage.textContent = error.message;
}

document.querySelectorAll('[data-view]').forEach((button) => {
  button.addEventListener('click', () => setView(button.dataset.view));
});

document.querySelectorAll('[data-add-student]').forEach((button) => {
  button.addEventListener('click', () => openStudentDialog());
});

document.querySelectorAll('[data-open-directory]').forEach((button) => {
  button.addEventListener('click', () => setView('students'));
});

document.querySelector('#close-dialog').addEventListener('click', closeStudentDialog);
document.querySelector('#cancel-dialog').addEventListener('click', closeStudentDialog);
studentDialog.addEventListener('click', (event) => {
  if (event.target === studentDialog) closeStudentDialog();
});
studentDialog.addEventListener('close', () => {
  studentForm.reset();
  studentForm.dataset.id = '';
  formMessage.textContent = '';
});

studentForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  formMessage.textContent = '';

  if (!studentForm.reportValidity()) return;

  const student = {
    studentId: studentForm.elements.studentId.value.trim(),
    name: studentForm.elements.name.value.trim(),
    email: studentForm.elements.email.value.trim(),
    phone: studentForm.elements.phone.value.trim(),
    department: studentForm.elements.department.value.trim(),
    course: studentForm.elements.course.value.trim(),
    year: Number(studentForm.elements.year.value),
    status: studentForm.elements.status.value
  };
  const id = studentForm.dataset.id;
  saveButton.disabled = true;

  try {
    await request(id ? `/api/students/${encodeURIComponent(id)}` : '/api/students', {
      method: id ? 'PUT' : 'POST',
      body: JSON.stringify(student)
    });
    closeStudentDialog();
    await Promise.all([loadDashboard(), loadStudents()]);
  } catch (error) {
    showFormError(error);
  } finally {
    saveButton.disabled = false;
  }
});

studentList.addEventListener('click', async (event) => {
  const button = event.target.closest('button[data-action]');
  if (!button) return;

  const student = state.students.find((item) => item._id === button.dataset.id);
  if (!student) return;

  if (button.dataset.action === 'edit') {
    openStudentDialog(student);
    return;
  }

  if (!window.confirm(`Delete the record for ${student.name}? This action cannot be undone.`)) return;
  button.disabled = true;
  try {
    await request(`/api/students/${encodeURIComponent(student._id)}`, { method: 'DELETE' });
    await Promise.all([loadDashboard(), loadStudents()]);
  } catch (error) {
    document.querySelector('#directory-error').textContent = error.message;
  } finally {
    button.disabled = false;
  }
});

const applyFilters = () => {
  state.page = 1;
  loadStudents();
};

searchInput.addEventListener('input', () => {
  window.clearTimeout(state.searchTimer);
  state.searchTimer = window.setTimeout(applyFilters, 280);
});
[departmentFilter, courseFilter, statusFilter, yearFilter, sortFilter].forEach((filter) => {
  filter.addEventListener('change', applyFilters);
});

previousPageButton.addEventListener('click', () => {
  if (state.page > 1) {
    state.page -= 1;
    loadStudents();
  }
});
nextPageButton.addEventListener('click', () => {
  if (state.page < state.totalPages) {
    state.page += 1;
    loadStudents();
  }
});

document.querySelector('#menu-button').addEventListener('click', (event) => {
  const sidebar = document.querySelector('#sidebar');
  const isOpen = sidebar.classList.toggle('is-open');
  event.currentTarget.setAttribute('aria-expanded', String(isOpen));
});

document.addEventListener('keydown', (event) => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault();
    setView('students');
    searchInput.focus();
  }
});

setText('#today-label', new Intl.DateTimeFormat(undefined, {
  weekday: 'short',
  month: 'short',
  day: 'numeric',
  year: 'numeric'
}).format(new Date()));
setText('#shortcut-hint', /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘ K' : 'Ctrl K');
loadDashboard();
