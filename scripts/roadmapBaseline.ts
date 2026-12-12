import { deepSeekPost, generateObject, searchMaterials, type GenerationUpdate } from '../src/roadmap/client'
import { describeModelIssues, ModelOutputError } from '../src/roadmap/roadmapDiagnostics'
import { GenerationError, validateRoadmapCandidate } from '../src/roadmap/schema'
import { roadmapSystemPrompt } from '../src/roadmap/generationPrompt'
import skill from '../.agents/skills/learning-roadmap/SKILL.md?raw'

// Single-search baseline for paired evaluation with the same current teaching rules.
export async function requestBaseline(key: string, topic: string, signal: AbortSignal, notify: (event: GenerationUpdate) => void, request: typeof fetch) {
  const post = deepSeekPost(key, signal, request)
  const { sources } = await searchMaterials(post, topic, signal, notify)
  if (!sources.length) throw new GenerationError('search')
  return generateObject(post, signal, notify, {
    prompt: roadmapSystemPrompt(skill), input: { topic, research: { sources } }, preview: true,
    validate(candidate) {
      const result = validateRoadmapCandidate(candidate, sources)
      if (!result.success) throw new ModelOutputError(describeModelIssues(result.error.issues))
      return result.data
    },
  })
}
