import { useState } from 'react'
import { errorMessage } from '../../api/client'
import { IMAGE_ACCEPT, checkImage, uploadImage } from '../../api/images'
import { Field, Spinner } from '../ui'

/** Uploads as soon as a file is chosen and passes its URL to onChange. */
export default function ImageUpload({ label, value, onChange }) {
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')

  async function handleFile(e) {
    const file = e.target.files[0]
    e.target.value = '' // lets the same file be chosen again
    if (!file) return
    const problem = checkImage(file)
    setError(problem || '')
    if (problem) return

    setUploading(true)
    try {
      onChange(await uploadImage(file))
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setUploading(false)
    }
  }

  return (
    <div>
      <Field label={label} error={error}>
        {value && <img src={value} alt="" className="mb-2 h-20 rounded-lg object-cover" />}
        <input
          type="file"
          accept={IMAGE_ACCEPT}
          disabled={uploading}
          onChange={handleFile}
          className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-md file:border-0 file:bg-indigo-50 file:px-3 file:py-1.5 file:text-indigo-700"
        />
      </Field>
      {uploading && <Spinner className="mt-2 h-4 w-4" />}
      {value && !uploading && (
        <button type="button" onClick={() => onChange('')} className="mt-1 text-xs text-red-600 hover:underline">
          Remove image
        </button>
      )}
    </div>
  )
}
