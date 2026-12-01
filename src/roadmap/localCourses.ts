import { GUIDED_COURSES } from '../data/catalog'
import { SONGS } from '../data/course'
import { INTERACTIVE_COURSES } from '../data/interactive-course'

export function localCourseLinks(text: string) {
  const links: { title: string; href: string }[] = []
  const ukulele = /尤克[里丽]{2}|乌克丽丽|ukulele/i.test(text)
  if (/半音阶口琴|口琴|chromatic harmonica/i.test(text)) {
    for (const course of GUIDED_COURSES.filter(({ skill }) => skill.id === 'chromatic-harmonica')) {
      links.push({ title: course.title, href: `#/guided-course/${encodeURIComponent(course.id)}` })
    }
  }
  if (ukulele) {
    const query = text.toLowerCase()
    for (const song of SONGS.filter(({ title }) => title.toLowerCase().split(/[（）()]/).some((name) => name.trim().length > 1 && query.includes(name.trim())))) {
      links.push({ title: song.title, href: `#/song/${encodeURIComponent(song.id)}` })
    }
    for (const course of INTERACTIVE_COURSES) {
      if ((course.id.includes('fingerstyle') && /指弹|fingerstyle/i.test(text)) || (course.id.includes('singalong') && /弹唱|strum/i.test(text))) {
        links.push({ title: course.title, href: `#/workshop/${encodeURIComponent(course.id)}` })
      }
    }
    if (!links.length) links.push({ title: '尤克里里课程', href: '#/skill/ukulele' })
  }
  return links
}
