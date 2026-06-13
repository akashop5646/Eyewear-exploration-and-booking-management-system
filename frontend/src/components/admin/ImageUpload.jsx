import { useState, useRef, useEffect } from "react";
import Cropper from "react-easy-crop";
import SmoothModal from "../SmoothModal";
import { resolveMediaUrl } from "../../utils/mediaUrl";

const BASE_ZOOM = 1;
const MAX_ZOOM = 3;
const ZOOM_STEP = 0.01;

const ImageUpload = ({ images, onImagesChange, maxImages = 5 }) => {
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState("");
  const [error, setError] = useState("");
  const [previewImages, setPreviewImages] = useState([]);
  const [showPreview, setShowPreview] = useState(false);
  const [mainIndex, setMainIndex] = useState(0);
  const [showCropModal, setShowCropModal] = useState(false);
  const [cropQueue, setCropQueue] = useState([]);
  const [cropResults, setCropResults] = useState([]);
  const [currentCropIndex, setCurrentCropIndex] = useState(0);
  const [cropImageSrc, setCropImageSrc] = useState("");
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(BASE_ZOOM);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState(null);
  const [processingCrop, setProcessingCrop] = useState(false);
  const [cropSize, setCropSize] = useState({ width: 280, height: 280 });
  const [pendingCropModalOpen, setPendingCropModalOpen] = useState(false);
  const fileInputRef = useRef(null);
  const responsiveCropSizeRef = useRef({ width: 280, height: 280 });

  useEffect(() => {
    const updateCropSize = () => {
      const width = window.innerWidth;
      let nextSize;

      if (width >= 1280) {
        nextSize = { width: 360, height: 360 };
      } else if (width >= 1024) {
        nextSize = { width: 340, height: 340 };
      } else if (width >= 768) {
        nextSize = { width: 300, height: 300 };
      } else if (width >= 640) {
        nextSize = { width: 280, height: 280 };
      } else {
        nextSize = { width: 250, height: 250 };
      }

      responsiveCropSizeRef.current = nextSize;
      setCropSize(nextSize);
    };

    updateCropSize();
    window.addEventListener("resize", updateCropSize);
    return () => window.removeEventListener("resize", updateCropSize);
  }, []);

  useEffect(() => {
    if (!pendingCropModalOpen || !cropImageSrc) return;

    // Mount crop modal only after image source state is available.
    setShowCropModal(true);
    setPendingCropModalOpen(false);
  }, [pendingCropModalOpen, cropImageSrc]);

  const loadImageFromSource = (sourceUrl) => {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("Failed to read image"));
      img.src = sourceUrl;
    });
  };

  const cropAndCompressImage = async (
    sourceUrl,
    originalName,
    cropArea,
    maxWidth = 1200,
    quality = 0.82,
  ) => {
    const getCroppedImg = async (imageSource, pixelCrop) => {
      const image = await loadImageFromSource(imageSource);
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(pixelCrop.width));
      canvas.height = Math.max(1, Math.round(pixelCrop.height));

      const ctx = canvas.getContext("2d");
      if (!ctx) {
        throw new Error("Failed to process image");
      }

      // Paint white first so letterboxed areas export as white instead of transparent/black.
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.drawImage(
        image,
        pixelCrop.x,
        pixelCrop.y,
        pixelCrop.width,
        pixelCrop.height,
        0,
        0,
        canvas.width,
        canvas.height,
      );

      return canvas;
    };

    const cropCanvas = await getCroppedImg(sourceUrl, cropArea);

    let targetCanvas = cropCanvas;
    if (cropCanvas.width > maxWidth) {
      const scaledCanvas = document.createElement("canvas");
      scaledCanvas.width = maxWidth;
      scaledCanvas.height = Math.round((cropCanvas.height * maxWidth) / cropCanvas.width);

      const scaledCtx = scaledCanvas.getContext("2d");
      if (!scaledCtx) {
        throw new Error("Failed to process image");
      }
      scaledCtx.fillStyle = "#ffffff";
      scaledCtx.fillRect(0, 0, scaledCanvas.width, scaledCanvas.height);
      scaledCtx.drawImage(cropCanvas, 0, 0, scaledCanvas.width, scaledCanvas.height);
      targetCanvas = scaledCanvas;
    }

    const blob = await new Promise((resolve, reject) => {
      targetCanvas.toBlob(
        (result) => {
          if (!result) {
            reject(new Error("Failed to process image"));
            return;
          }
          resolve(result);
        },
        "image/jpeg",
        quality,
      );
    });

    const safeName = originalName.replace(/\.[^.]+$/, "") || "product-image";
    return {
      file: new File([blob], `${safeName}-crop.jpg`, {
        type: "image/jpeg",
        lastModified: Date.now(),
      }),
      preview: URL.createObjectURL(blob),
    };
  };

  const revokeCropQueueUrls = (queueItems = []) => {
    queueItems.forEach((item) => {
      if (item?.sourceUrl) URL.revokeObjectURL(item.sourceUrl);
    });
  };

  const clearCropState = () => {
    revokeCropQueueUrls(cropQueue);
    cropResults.forEach((item) => URL.revokeObjectURL(item.preview));
    setShowCropModal(false);
    setPendingCropModalOpen(false);
    setCropQueue([]);
    setCropResults([]);
    setCurrentCropIndex(0);
    setCropImageSrc("");
    setCrop({ x: 0, y: 0 });
    setZoom(BASE_ZOOM);
    setCropSize(responsiveCropSizeRef.current);
    setCroppedAreaPixels(null);
    setProcessingCrop(false);
  };

  const openCropForIndex = (queueItems, index) => {
    const queueItem = queueItems[index];
    setCurrentCropIndex(index);
    setCropImageSrc(queueItem?.sourceUrl || "");
    setCrop({ x: 0, y: 0 });
    setZoom(BASE_ZOOM);
    setCropSize(responsiveCropSizeRef.current);
    setCroppedAreaPixels(null);
  };

  const onMediaLoaded = (mediaSize = {}) => {
    const baseSize = responsiveCropSizeRef.current;
    const mediaNaturalWidth = mediaSize.naturalWidth || mediaSize.width || baseSize.width;
    const mediaNaturalHeight = mediaSize.naturalHeight || mediaSize.height || baseSize.height;

    const nextSquare = Math.max(
      1,
      Math.floor(
        Math.min(baseSize.width, baseSize.height, mediaNaturalWidth, mediaNaturalHeight),
      ),
    );

    // Match crop window to real image bounds so opening state does not auto-zoom wide images.
    setCropSize({ width: nextSquare, height: nextSquare });
    setCrop({ x: 0, y: 0 });
    setZoom(BASE_ZOOM);
  };

  const onCropComplete = (_, areaPixels) => {
    setCroppedAreaPixels(areaPixels);
  };

  const saveCurrentCrop = async () => {
    const currentItem = cropQueue[currentCropIndex];
    if (!currentItem || !croppedAreaPixels) return;

    setProcessingCrop(true);
    try {
      const cropped = await cropAndCompressImage(
        currentItem.sourceUrl,
        currentItem.file.name,
        croppedAreaPixels,
      );
      const nextResults = [...cropResults, cropped];
      const nextIndex = currentCropIndex + 1;

      if (nextIndex < cropQueue.length) {
        setCropResults(nextResults);
        openCropForIndex(cropQueue, nextIndex);
      } else {
        revokeCropQueueUrls(cropQueue);
        setShowCropModal(false);
        setPendingCropModalOpen(false);
        setCropQueue([]);
        setCropResults([]);
        setCurrentCropIndex(0);
        setCropImageSrc("");
        setCrop({ x: 0, y: 0 });
        setZoom(BASE_ZOOM);
        setCropSize(responsiveCropSizeRef.current);
        setCroppedAreaPixels(null);

        if (nextResults.length > 1) {
          setPreviewImages(nextResults);
          setMainIndex(0);
          setShowPreview(true);
        } else {
          await uploadImages(nextResults);
        }
      }
    } catch (err) {
      setError(err.message || "Failed to crop image");
      clearCropState();
    } finally {
      setProcessingCrop(false);
    }
  };

  const cancelCropFlow = () => {
    clearCropState();
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const files = Array.from(e.dataTransfer.files);
    handleFiles(files);
  };

  const handleFileSelect = (e) => {
    const files = Array.from(e.target.files);
    handleFiles(files);
    e.target.value = "";
  };

  const handleFiles = async (files) => {
    const imageFiles = files.filter((file) =>
      ["image/jpeg", "image/jpg", "image/png", "image/webp"].includes(
        file.type,
      ),
    );

    if (imageFiles.length === 0) {
      setError("Only JPEG, PNG, and WebP images are allowed");
      return;
    }

    if (images.length + imageFiles.length > maxImages) {
      setError(`Maximum ${maxImages} images allowed`);
      return;
    }

    setError("");
    const queueItems = imageFiles.map((file) => ({
      file,
      sourceUrl: URL.createObjectURL(file),
    }));

    setCropQueue(queueItems);
    setCropResults([]);
    setPendingCropModalOpen(true);
    openCropForIndex(queueItems, 0);
  };

  const uploadImages = async (imagesToUpload) => {
    setUploading(true);
    setUploadStatus("Uploading...");

    try {
      const adminInfo = JSON.parse(localStorage.getItem("adminInfo"));
      const formData = new FormData();
      imagesToUpload.forEach((img) => formData.append("images", img.file));

      const response = await fetch("/api/upload/products", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${adminInfo?.token}`,
        },
        body: formData,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Upload failed");
      }

      onImagesChange([...images, ...data.images]);

      // Cleanup preview URLs
      imagesToUpload.forEach((img) => URL.revokeObjectURL(img.preview));
    } catch (err) {
      setError(err.message || "Failed to upload images");
    } finally {
      setUploading(false);
      setUploadStatus("");
      setShowPreview(false);
      setPreviewImages([]);
    }
  };

  const confirmMainSelection = () => {
    const reordered = [...previewImages];
    if (mainIndex !== 0) {
      const [main] = reordered.splice(mainIndex, 1);
      reordered.unshift(main);
    }
    uploadImages(reordered);
  };

  const cancelPreview = () => {
    previewImages.forEach((img) => URL.revokeObjectURL(img.preview));
    setShowPreview(false);
    setPreviewImages([]);
    setMainIndex(0);
  };

  const removeFromPreview = (index) => {
    const newPreviews = [...previewImages];
    URL.revokeObjectURL(newPreviews[index].preview);
    newPreviews.splice(index, 1);

    if (newPreviews.length === 0) {
      cancelPreview();
      return;
    }

    setPreviewImages(newPreviews);
    if (mainIndex >= newPreviews.length) {
      setMainIndex(newPreviews.length - 1);
    } else if (index < mainIndex) {
      setMainIndex(mainIndex - 1);
    }
  };

  const removeImage = async (index) => {
    const imageUrl = images[index];

    try {
      const adminInfo = JSON.parse(localStorage.getItem("adminInfo"));
      await fetch(`/api/upload/products`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${adminInfo?.token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ url: imageUrl }),
      });
    } catch (err) {
      console.error("Failed to delete image from Cloudinary:", err);
    }

    const newImages = images
      .filter((_, i) => i !== index)
      .filter((img) => img && typeof img === "string" && img.trim());
    onImagesChange(newImages);
  };

  const setAsMain = (index) => {
    if (index === 0) return;
    const newImages = [...images];
    const [mainImage] = newImages.splice(index, 1);
    newImages.unshift(mainImage);
    onImagesChange(newImages);
  };

  const getFullUrl = (url) => {
    return resolveMediaUrl(url, "");
  };

  return (
    <div className="space-y-4">
      {/* Crop Modal */}
      <SmoothModal isOpen={showCropModal} onClose={cancelCropFlow}>
        <div
          className="bg-white rounded-2xl p-4 sm:p-6 w-full max-w-lg md:max-w-3xl lg:max-w-4xl shadow-xl max-h-[90vh] overflow-y-auto"
          onClick={(e) => e.stopPropagation()}
        >
          <h3 className="text-base sm:text-lg font-bold text-gray-900 mb-1 sm:mb-2">
            Crop Image
          </h3>
          <p className="text-xs sm:text-sm text-gray-500 mb-3 sm:mb-4">
            Image {currentCropIndex + 1} of {Math.max(1, cropQueue.length)}
          </p>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-5 items-start">
            <div className="md:col-span-2 relative w-full h-72 sm:h-80 md:h-96 lg:h-105 bg-gray-100 rounded-xl overflow-hidden">
              {cropImageSrc && (
                <Cropper
                  image={cropImageSrc}
                  crop={crop}
                  zoom={zoom}
                  minZoom={BASE_ZOOM}
                  cropSize={cropSize}
                  aspect={1}
                  restrictPosition={false}
                  onCropChange={setCrop}
                  onZoomChange={setZoom}
                  onCropComplete={onCropComplete}
                  onMediaLoaded={onMediaLoaded}
                  objectFit="contain"
                />
              )}
            </div>

            <div className="md:col-span-1 flex flex-col gap-4 md:pt-2">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Zoom
                </label>
                <input
                  type="range"
                  min={BASE_ZOOM}
                  max={MAX_ZOOM}
                  step={ZOOM_STEP}
                  value={zoom}
                  onChange={(e) => setZoom(Number(e.target.value))}
                  className="w-full accent-primary"
                />
              </div>

              <div className="flex flex-col gap-3 mt-1">
                <button
                  type="button"
                  onClick={saveCurrentCrop}
                  disabled={processingCrop}
                  className="w-full bg-primary text-white py-2.5 rounded-lg font-medium hover:bg-primary/90 disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {processingCrop ? (
                    <>
                      <span className="animate-spin material-symbols-outlined text-lg">
                        progress_activity
                      </span>
                      Saving...
                    </>
                  ) : (
                    <>
                      <span className="material-symbols-outlined text-lg">
                        crop
                      </span>
                      Save Crop
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={cancelCropFlow}
                  className="w-full border border-gray-300 text-gray-700 py-2.5 rounded-lg font-medium hover:bg-gray-50"
                  disabled={processingCrop}
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      </SmoothModal>

      {/* Preview Modal for selecting main image */}
      <SmoothModal isOpen={showPreview} onClose={() => {}}>
        <div
          className="bg-white rounded-2xl p-4 sm:p-6 max-w-lg w-full shadow-xl"
          onClick={(e) => e.stopPropagation()}
        >
          <h3 className="text-base sm:text-lg font-bold text-gray-900 mb-1 sm:mb-2">
            Select Main Image
          </h3>
          <p className="text-xs sm:text-sm text-gray-500 mb-3 sm:mb-4">
            Use ⭐ to set main image, ✕ to remove
          </p>

          <div className="grid grid-cols-3 gap-3 mb-4">
            {previewImages.map((img, index) => (
              <div
                key={index}
                onClick={() => setMainIndex(index)}
                className={`relative cursor-pointer rounded-lg overflow-hidden aspect-square transition-all ${
                  mainIndex === index
                    ? "ring-4 ring-primary ring-offset-2 scale-105"
                    : "hover:ring-2 hover:ring-gray-300"
                }`}
              >
                <img
                  src={img.preview}
                  alt={`Preview ${index + 1}`}
                  className="w-full h-full object-cover"
                />

                {/* Star button - top left */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMainIndex(index);
                  }}
                  className={`absolute top-2 left-2 p-1.5 rounded-full transition-all shadow-md ${
                    mainIndex === index
                      ? "bg-primary/90 backdrop-blur-sm"
                      : "bg-white/90 backdrop-blur-sm hover:bg-white"
                  }`}
                  title={mainIndex === index ? "Main image" : "Set as main"}
                >
                  <span
                    className={`material-symbols-outlined text-base ${
                      mainIndex === index ? "text-white" : "text-yellow-500"
                    }`}
                  >
                    {mainIndex === index ? "star" : "star_outline"}
                  </span>
                </button>

                {/* Delete button - top right */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    removeFromPreview(index);
                  }}
                  className="absolute top-2 right-2 p-1.5 bg-red-500/90 backdrop-blur-sm rounded-full hover:bg-red-600 transition-all shadow-md"
                  title="Remove this image"
                >
                  <span className="material-symbols-outlined text-base text-white">
                    close
                  </span>
                </button>
              </div>
            ))}
          </div>

          <div className="flex gap-3">
            <button
              onClick={cancelPreview}
              className="flex-1 border border-gray-300 text-gray-700 py-2.5 rounded-lg font-medium hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              onClick={confirmMainSelection}
              disabled={uploading}
              className="flex-1 bg-primary text-white py-2.5 rounded-lg font-medium hover:bg-primary/90 flex items-center justify-center gap-2"
            >
              {uploading ? (
                <>
                  <span className="animate-spin material-symbols-outlined text-lg">
                    progress_activity
                  </span>
                  Uploading...
                </>
              ) : (
                <>
                  <span className="material-symbols-outlined text-lg">
                    cloud_upload
                  </span>
                  Upload Images
                </>
              )}
            </button>
          </div>
        </div>
      </SmoothModal>

      {/* Drop Zone */}
      <div
        onClick={() => fileInputRef.current?.click()}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`
          border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-all
          ${
            isDragging
              ? "border-primary bg-primary/5"
              : "border-gray-300 hover:border-primary hover:bg-gray-50"
          }
          ${uploading ? "opacity-50 pointer-events-none" : ""}
        `}
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="image/jpeg,image/jpg,image/png,image/webp"
          onChange={handleFileSelect}
          className="hidden"
        />

        {uploading ? (
          <div className="flex flex-col items-center gap-2">
            <span className="animate-spin material-symbols-outlined text-3xl text-primary">
              progress_activity
            </span>
            <p className="text-gray-500">{uploadStatus || "Processing..."}</p>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-2">
            <span className="material-symbols-outlined text-3xl text-gray-400">
              cloud_upload
            </span>
            <p className="text-gray-600 font-medium">
              Drop images here or click to upload
            </p>
            <p className="text-gray-400 text-sm">
              Any size - auto-compressed ({images.length}/{maxImages})
            </p>
          </div>
        )}
      </div>

      {/* Error Message */}
      {error && (
        <div className="text-red-500 text-sm flex items-center gap-1">
          <span className="material-symbols-outlined text-lg">error</span>
          {error}
        </div>
      )}

      {/* Uploaded Images Grid */}
      {images.length > 0 && (
        <div className="grid grid-cols-3 gap-3">
          {images.map((url, index) => (
            <div
              key={url}
              className={`relative group rounded-lg overflow-hidden aspect-square ${
                index === 0 ? "ring-2 ring-primary ring-offset-2" : ""
              }`}
            >
              <img
                src={getFullUrl(url)}
                alt={`Product ${index + 1}`}
                className="w-full h-full object-cover"
              />

              {/* Star button - top left */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (index !== 0) setAsMain(index);
                }}
                className={`absolute top-2 left-2 p-1.5 rounded-full transition-all shadow-md active:scale-95 ${
                  index === 0
                    ? "bg-primary/90 backdrop-blur-sm"
                    : "bg-white/90 backdrop-blur-sm hover:bg-white"
                }`}
                title={index === 0 ? "Main image" : "Set as main"}
              >
                <span
                  className={`material-symbols-outlined text-base ${
                    index === 0 ? "text-white" : "text-yellow-500"
                  }`}
                >
                  {index === 0 ? "star" : "star_outline"}
                </span>
              </button>

              {/* Delete button - top right */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  removeImage(index);
                }}
                className="absolute top-2 right-2 p-1.5 bg-red-500/90 backdrop-blur-sm rounded-full hover:bg-red-600 transition-all shadow-md active:scale-95"
                title="Remove image"
              >
                <span className="material-symbols-outlined text-base text-white">
                  close
                </span>
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Help text */}
      <p className="text-gray-400 text-xs">
        First image is the main product image. When uploading multiple images,
        you'll choose which one is main.
      </p>
    </div>
  );
};

export default ImageUpload;
