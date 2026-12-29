/**
 * Motor ECS (Entity-Component-System) leve para jogos HTML5.
 * - Entidades: inteiros únicos
 * - Componentes: dados puros armazenados por tipo
 * - Eventos: double-buffered (escrita no frame atual, leitura limpa e Observers)
 */
export class EventBus {
  constructor() {
    this.writeQueue = [];
    this.readQueue = [];
    this.observers = new Map();
  }

  on(type, handler) {
    if (!this.observers.has(type)) this.observers.set(type, []);
    this.observers.get(type).push(handler);
  }

  send(type, payload = {}) {
    this.writeQueue.push({ type, payload });
  }

  /** Despacha eventos pendentes para os observadores e troca os buffers */
  flush() {
    this.readQueue = this.writeQueue;
    this.writeQueue = [];

    for (const ev of this.readQueue) {
      const list = this.observers.get(ev.type);
      if (!list) continue;
      for (const fn of list) fn(ev.payload);
    }
  }

  iter(type) {
    return this.readQueue.filter((e) => e.type === type).map((e) => e.payload);
  }

  clear() {
    this.writeQueue.length = 0;
    this.readQueue.length = 0;
  }
}

export class World {
  constructor() {
    this.nextId = 1;
    this.entities = new Set();
    this.stores = new Map(); // componentName -> Map(entityId, data)
    this.destroyQueue = new Set();
    this.events = new EventBus();
    this.resources = {};
  }

  reset() {
    this.nextId = 1;
    this.entities.clear();
    this.stores.clear();
    this.destroyQueue.clear();
    this.events.clear();
  }

  createEntity(components = {}) {
    const id = this.nextId++;
    this.entities.add(id);
    for (const [name, data] of Object.entries(components)) {
      this.add(id, name, data);
    }
    return id;
  }

  add(id, name, data) {
    if (!this.stores.has(name)) this.stores.set(name, new Map());
    this.stores.get(name).set(id, data);
    return data;
  }

  get(id, name) {
    return this.stores.get(name)?.get(id);
  }

  has(id, name) {
    return this.stores.get(name)?.has(id) ?? false;
  }

  remove(id, name) {
    this.stores.get(name)?.delete(id);
  }

  deferDestroy(id) {
    this.destroyQueue.add(id);
  }

  flushDestroyed() {
    for (const id of this.destroyQueue) {
      this.entities.delete(id);
      for (const store of this.stores.values()) {
        store.delete(id);
      }
    }
    this.destroyQueue.clear();
  }

  /** Consulta entidades que possuem todos os componentes solicitados */
  query(...names) {
    if (names.length === 0) return [];
    let smallestStore = null;

    for (const name of names) {
      const store = this.stores.get(name);
      if (!store || store.size === 0) return [];
      if (!smallestStore || store.size < smallestStore.size) {
        smallestStore = store;
      }
    }

    const result = [];
    for (const id of smallestStore.keys()) {
      let ok = true;
      for (const name of names) {
        if (!this.stores.get(name).has(id)) {
          ok = false;
          break;
        }
      }
      if (ok) result.push(id);
    }
    return result;
  }
}