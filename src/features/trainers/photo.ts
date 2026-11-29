export function validatePhoto(file: File) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 20_000_000) {
    throw new Error('Choose a JPEG, PNG, or WebP photo under 20 MB.')
  }
}

export async function compressPhoto(file: File) {
  validatePhoto(file)
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error('This photo could not be opened. Try a different file.')
  })
  try {
    const scale = Math.min(1, 1000 / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(bitmap.width * scale))
    canvas.height = Math.max(1, Math.round(bitmap.height * scale))
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Photo compression is unavailable on this browser.')
    context.fillStyle = '#090A0C'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    return new Promise<Blob>((resolve, reject) => canvas.toBlob((photo) => {
      if (photo?.type === 'image/jpeg') resolve(photo)
      else reject(new Error('This photo could not be converted to JPEG.'))
    }, 'image/jpeg', 0.5))
  } finally {
    bitmap.close()
  }
}
