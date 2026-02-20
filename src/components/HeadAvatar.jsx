import React from 'react';

const HeadAvatar = ({ uuid, size = 32, className = '' }) => {
    // Determine scale based on size relative to 8x8 pixels (head size)
    // Actually, we just want to fill the container.
    // The head face is 1/8th of the width and 1/8th of the height of the texture (64x64).
    // Specifically, the head front face is at (8, 8) with size (8, 8).
    // So we need to shift by -100% (of the container size) and scale the image to 800%.

    return (
        <div
            className={`relative overflow-hidden bg-neutral-800 ${className}`}
            style={{ width: size, height: size }}
        >
            {uuid ? (
                <div
                    className="absolute inset-0 w-full h-full"
                    style={{
                        backgroundImage: `url('https://vzge.me/processedskin/${uuid}')`,
                        backgroundSize: '800%', // 8x scale to make the 8px head fill the container
                        backgroundPosition: '-100% -100%', // Shift to the head face
                        imageRendering: 'pixelated',
                    }}
                />
            ) : (
                <div className="flex items-center justify-center w-full h-full text-neutral-500">
                    ?
                </div>
            )}
        </div>
    );
};

export default HeadAvatar;
