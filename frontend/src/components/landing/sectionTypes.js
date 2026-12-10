// What each section type is called and which inputs the builder shows for it.
// body / image: the section's own text and picture.
// item: inputs for each entry in the section's list (see SectionItem in the backend).

export const SECTION_TYPES = {
  about: { label: 'About the Event', body: 'Description', image: true },
  schedule: {
    label: 'Event Schedule',
    item: { name: 'session', title: 'Session', subtitle: 'Time', text: 'Details' },
  },
  speakers: {
    label: 'Speakers & Guests',
    item: { name: 'speaker', title: 'Name', subtitle: 'Role or company', text: 'Bio', image_url: 'Photo' },
  },
  sponsors: {
    label: 'Sponsors',
    item: { name: 'sponsor', title: 'Name', image_url: 'Logo', link: 'Website (https://…)' },
  },
  venue: { label: 'Venue Details', body: 'Address and directions', image: true },
  faqs: { label: 'FAQs', item: { name: 'question', title: 'Question', text: 'Answer' } },
  contact: { label: 'Contact Information', body: 'Contact details' },
  gallery: { label: 'Image Gallery', item: { name: 'image', title: 'Caption', image_url: 'Image' } },
}

export function newSection(type) {
  return {
    id: crypto.randomUUID(),
    type,
    title: SECTION_TYPES[type].label,
    body: '',
    image_url: '',
    items: [],
  }
}

export function newItem() {
  return { title: '', subtitle: '', text: '', image_url: '', link: '' }
}
