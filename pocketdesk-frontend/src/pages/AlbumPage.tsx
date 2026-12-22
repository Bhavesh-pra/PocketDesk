import { useCallback, useEffect,useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import API from "../services/api";

interface Image {
_id:string;
fileName:string;
filePath:string;
}

export default function AlbumPage(){

const { albumId } = useParams();

const [images,setImages] = useState<Image[]>([]);
const [file,setFile] = useState<File | null>(null);
const [confirmingDelete, setConfirmingDelete] = useState<string | null>(null);

const navigate = useNavigate();

const loadImages = useCallback(async ()=>{

try{

const res = await API.get(`/images/list/${albumId}`);

setImages(res.data);

}catch {
console.log("Failed loading images");
}

}, [albumId]);

useEffect(()=>{
const controller = new AbortController();
API.get("/images/list/" + albumId, {signal:controller.signal})
.then(({data}) => setImages(data)).catch(() => {});
return () => controller.abort();
},[albumId]);


const uploadImage = async ()=>{

if(!file) return;

const formData = new FormData();

formData.append("image",file);

try{

await API.post(`/images/upload/${albumId}`,formData);

setFile(null);

loadImages();

}catch {
console.log("Upload failed");
}

};



const deleteImage = async (id: string) => {
  try {
    await API.delete(`/images/${id}`);
    loadImages();
  } catch {
    console.log("Delete failed");
  }
};


return(

<div className="space-y-8">

      <button
        onClick={() => navigate("/images")}
        className="flex items-center gap-2 text-[#5A6275] hover:text-[#141824] transition-colors mb-4 group"
      >
        <ArrowLeft size={16} className="group-hover:-translate-x-1 transition-transform" />
        <span className="text-sm font-medium">Back to Albums</span>
      </button>

      <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#141824]">
        Album Images
      </h1>

      <div className="border border-[#E4E1D8] rounded-2xl p-6 bg-white shadow-paper flex flex-wrap items-center gap-4">
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={(e) => setFile(e.target.files?.[0] || null)}
          className="text-sm text-[#5A6275] file:mr-3 file:bg-[#EFECE4] file:text-[#141824] file:font-medium file:px-3.5 file:py-1.5 file:rounded-lg file:border file:border-[#E4E1D8] file:cursor-pointer"
        />

        <button
          onClick={uploadImage}
          disabled={!file}
          className="bg-[#0F766E] hover:bg-[#0D615B] disabled:opacity-50 text-white px-5 py-2 rounded-xl text-sm font-semibold transition shadow-sm"
        >
          Upload
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {images.map((img) => {
          return (
            <div
              key={img._id}
              className="bg-white border border-[#E4E1D8] rounded-xl p-3 shadow-paper"
            >
              <img
                src={img.filePath}
                alt={img.fileName}
                className="w-full rounded-lg object-cover"
              />

              <div className="text-xs font-medium mt-2.5 text-[#141824] truncate">
                {img.fileName}
              </div>

              <div className="flex items-center gap-1.5 mt-2">
                {confirmingDelete === img._id ? (
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => {
                        deleteImage(img._id);
                        setConfirmingDelete(null);
                      }}
                      className="px-2 py-1 text-[10px] bg-[#E85D3F] hover:bg-[#D14B2E] text-white rounded-md transition-colors font-semibold"
                    >
                      Confirm
                    </button>
                    <button
                      onClick={() => setConfirmingDelete(null)}
                      className="p-1 hover:bg-[#EFECE4] text-[#5A6275] rounded-md transition"
                    >
                      <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => setConfirmingDelete(img._id)}
                    className="text-xs text-[#E85D3F] hover:text-[#D14B2E] font-medium transition-colors p-1"
                  >
                    Delete
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

</div>

);

}