import express from 'express';
import cors from 'cors';
import { prisma } from './lib/utils'

export const app = express();

const port = 3000;

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cors());

app.get('/tasks', async (req, res) => {

  const tasks = await prisma.task.findMany();

  res.status(200).json(tasks)
});

app.post('/task', async (req, res) => {
  const { title, description } = req.body;

  await prisma.task.create({
    data: {
      title,
      description,
    }
  });

  res.status(201).json({
    message: 'Task created successfully',
    task: {
      title,
      description,
    }
  });

})

export const server = app.listen(port, () => {
  console.log(`Server running on http://localhost:3000`);
});