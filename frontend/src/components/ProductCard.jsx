import { memo } from "react";
import { Link } from "react-router-dom";
import { FaShoppingBag } from "react-icons/fa";

const ProductCard = ({ product }) => {
  return (
    <div className="bg-white rounded-xl shadow-sm hover:shadow-md transition-shadow overflow-hidden group">
      <div className="relative aspect-square overflow-hidden bg-gray-100">
        <img
          src={product.images[0]}
          alt={product.name}
          loading="lazy"
          decoding="async"
          width="400"
          height="400"
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
        />
        <div className="absolute inset-0 bg-black/5 opacity-0 group-hover:opacity-100 transition-opacity" />
      </div>

      <div className="p-4">
        <div className="flex justify-between items-start mb-2">
          <div>
            <h3 className="font-bold text-gray-900 line-clamp-1">
              {product.name}
            </h3>
            <p className="text-xs text-gray-500">
              {product.category} • {product.type}
            </p>
          </div>
          <span className="font-bold text-amber-600">${product.price}</span>
        </div>

        <Link
          to={`/product/${product._id}`}
          className="w-full mt-3 flex items-center justify-center gap-2 bg-gray-900 text-white py-2 rounded-lg text-sm font-medium hover:bg-amber-600 transition-colors"
        >
          <FaShoppingBag size={14} />
          View Details
        </Link>
      </div>
    </div>
  );
};

export default memo(ProductCard);
