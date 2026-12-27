import { createContext, useContext } from 'react';

// Images picked in the form wait here (in memory only) until "Save & deploy" commits them.
//   uploads: { [value]: { value, path, bytes, mime, size, blobSha, dataUrl, saved } }
// where value is what is stored in the content file, for example img/hero-portrait-3f9a1c2b.webp.
export const UploadContext = createContext({ uploads: {}, addUpload: () => {} });

export const useUploads = () => useContext(UploadContext);
