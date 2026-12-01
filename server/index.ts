import { createRoadmapServer } from './http.ts'
import { createProvider } from './roadmap.ts'
import { API_PORT, LOCAL_HOST, PREVIEW_PORT, WEB_PORT } from './settings.ts'

const server = createRoadmapServer({
  origins: [WEB_PORT, PREVIEW_PORT].map((port) => `http://${LOCAL_HOST}:${port}`),
  environmentKey: process.env.DEEPSEEK_API_KEY,
  provider: createProvider,
})
server.listen(API_PORT, LOCAL_HOST, () => console.info(`拾艺 · 本机生成服务：http://${LOCAL_HOST}:${API_PORT}`))
