import cors from 'cors'
import express from 'express'
import http from 'http'
import authRoutes from './routes/auth.routes.js'
import userRoutes from './routes/user.routes.js'

const app = express()

app.use(express.json())
app.use(cors())

app.use('/auth', authRoutes)
app.use('/user', userRoutes)

app.get('/', (req, res) => {
	res.send("Server is running")
})

const PORT = process.env.PORT || 3000

const server = http.createServer(app)

server.listen(PORT, () => {
	console.log(`Server is running on port ${PORT}`)
})