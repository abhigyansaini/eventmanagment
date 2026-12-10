import api from './client'

const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp']
const MAX_IMAGE_BYTES = 5 * 1024 * 1024

export const IMAGE_ACCEPT = IMAGE_TYPES.join(',')

/** Returns an error message, or null if the file is fine. Same rules as the backend. */
export function checkImage(file) {
  if (!IMAGE_TYPES.includes(file.type)) return 'Use a JPG, PNG or WEBP image'
  if (file.size > MAX_IMAGE_BYTES) return 'Image must be 5 MB or smaller'
  return null
}

/** Uploads the file and returns its URL. */
export async function uploadImage(file) {
  const data = new FormData()
  data.append('file', file)
  const res = await api.post('/api/events/uploads/image', data)
  return res.data.url
}
