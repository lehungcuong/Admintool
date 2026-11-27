import { Router } from 'express';

// Generic CRUD route factory
export function createCrudRoutes(Model, options = {}) {
  const router = Router();
  const readFilter = options.readFilter || (() => ({}));
  const write = options.write || ((_req, _res, next) => next());
  const read = options.read || ((_req, _res, next) => next());
  const prepare = options.prepare || (input => input);

  // GET all
  router.get('/', read, async (req, res) => {
    try {
      const items = await Model.find(await readFilter(req)).sort({ createdAt: -1 });
      // Chuyển _id thành id cho frontend
      const mapped = items.map(item => {
        const obj = item.toObject();
        obj.id = obj._id.toString();
        delete obj._id;
        delete obj.__v;
        return obj;
      });
      res.json(mapped);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // GET by id
  router.get('/:id', read, async (req, res) => {
    try {
      const item = await Model.findOne({ $and: [await readFilter(req), { _id: req.params.id }] });
      if (!item) return res.status(404).json({ error: 'Không tìm thấy' });
      const obj = item.toObject();
      obj.id = obj._id.toString();
      delete obj._id;
      delete obj.__v;
      res.json(obj);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // POST create
  router.post('/', write, async (req, res) => {
    try {
      const item = await Model.create(await prepare(req.body));
      const obj = item.toObject();
      obj.id = obj._id.toString();
      delete obj._id;
      delete obj.__v;
      res.status(201).json(obj);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  // POST bulk create
  router.post('/bulk', write, async (req, res) => {
    try {
      const items = await Model.insertMany(await Promise.all(req.body.map(prepare)));
      const mapped = items.map(item => {
        const obj = item.toObject();
        obj.id = obj._id.toString();
        delete obj._id;
        delete obj.__v;
        return obj;
      });
      res.status(201).json(mapped);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  // PUT update
  router.put('/:id', write, async (req, res) => {
    try {
      const item = await Model.findByIdAndUpdate(req.params.id, await prepare(req.body), { new: true });
      if (!item) return res.status(404).json({ error: 'Không tìm thấy' });
      const obj = item.toObject();
      obj.id = obj._id.toString();
      delete obj._id;
      delete obj.__v;
      res.json(obj);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  // DELETE
  router.delete('/:id', write, async (req, res) => {
    try {
      const item = await Model.findByIdAndDelete(req.params.id);
      if (!item) return res.status(404).json({ error: 'Không tìm thấy' });
      // Run afterDelete callback if provided
      if (options.afterDelete) {
        await options.afterDelete(req.params.id);
      }
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  return router;
}
