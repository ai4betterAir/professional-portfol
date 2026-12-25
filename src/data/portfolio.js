// Build-time assembly. No raw data files are sent to the published pages.
import profile from './profile.json' with {type:'json'}
import home from './home.json' with {type:'json'}
import contact from './contact.json' with {type:'json'}
import researchPage from './research.json' with {type:'json'}
import roles from './editorial-roles.json' with {type:'json'}
import topics from './topics.json' with {type:'json'}
import records from './publications.json' with {type:'json'}
import career from './experience.json' with {type:'json'}
import education from './education.json' with {type:'json'}
import skills from './skills.json' with {type:'json'}
import training from './training.json' with {type:'json'}
import awards from './recognition.json' with {type:'json'}
import memberships from './memberships.json' with {type:'json'}

const publications = records.map(p => ({...p, ...profile.paperMetrics[p.id]}))
const researchFocusAreas = topics.map(topic => ({
  ...topic,
  papers: publications.filter(p => p.topic === topic.id)
    .sort((a,b) => (a.relatedOrder ?? Infinity) - (b.relatedOrder ?? Infinity))
    .map(p => p.id)
}))

export default {
  ...profile, home, contact, researchPage, publications, researchFocusAreas,
  personal: {...profile.personal, bio:home.bio, contact:{...profile.personal.contact,...contact}},
  research: {...profile.research, orcid:contact.orcid, googleScholar:contact.googleScholar, roles},
  experience:career.appointments, experienceIntro:career.intro,
  education, skills, training, awards, memberships
}
