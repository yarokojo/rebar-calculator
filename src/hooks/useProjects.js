import { useState } from 'react';

export const newProject = (name, items = [], price = {}) =>
  ({ id: `p${Date.now()}${Math.floor(Math.random() * 1000)}`, name, items, price });

export const FIRST_PROJECT = { id: 'first', name: 'My Project', items: [], price: {} };

export function useProjects() {
  const [projects, setProjects] = useState([FIRST_PROJECT]);
  const [activeId, setActiveId] = useState(FIRST_PROJECT.id);
  const project = projects.find((p) => p.id === activeId) || projects[0];
  const { items, price } = project;
  // Changes always go to the open project
  const changeProject = (key) => (value) => setProjects((list) => list.map(
    (p) => (p.id === project.id ? { ...p, [key]: typeof value === 'function' ? value(p[key]) : value } : p)));
  const setItems = changeProject('items');
  const setPrice = changeProject('price');
  const setCosts = changeProject('costs');
  const restoreProjects = (saved) => {
    // An order saved before projects existed becomes the first project
    const list = Array.isArray(saved.projects) && saved.projects.length
      ? saved.projects
      : [{ ...FIRST_PROJECT, items: saved.items || [], price: saved.price || {} }];
    setProjects(list);
    setActiveId(list.some((p) => p.id === saved.activeId) ? saved.activeId : list[0].id);
  };
  const createProject = (name) => {
    // Start with the current prices; labour and transport differ from job to job
    const wirePrices = Object.fromEntries(Object.entries(project.costs || {}).filter(([k]) => k.startsWith('wirePrice')));
    const made = { ...newProject(name, [], { ...price }), costs: wirePrices };
    setProjects((list) => [...list, made]);
    setActiveId(made.id);
  };
  const renameProject = (id, name) => setProjects((list) => list.map((p) => (p.id === id ? { ...p, name } : p)));
  const deleteProject = (id) => {
    const rest = projects.filter((p) => p.id !== id);
    const list = rest.length ? rest : [newProject('My Project')];
    setProjects(list);
    if (id === project.id) setActiveId(list[0].id);
  };
  return {
    projects, project, items, price, setItems, setPrice, setCosts,
    openProject: setActiveId, createProject, renameProject, deleteProject, restoreProjects,
  };
}
// END OF FILE
