// ==UserScript==
// @name         Google Maps Photo Downloader - All Locations
// @namespace    https://krazeplanet.com/
// @version      4.0
// @description  Add download buttons to Google Maps review photos and gallery photos
// @match        https://www.google.com/maps/*
// @match        https://maps.google.com/*
// @grant        GM_xmlhttpRequest
// @connect      googleusercontent.com
// @connect      lh3.googleusercontent.com
// ==/UserScript==

(function () {
    'use strict';

    /*
     * ============================================================
     * CONFIGURATION
     * ============================================================
     */

    const REVIEW_BUTTON_CLASS = 'kp-review-download-button';
    const GALLERY_BUTTON_CLASS = 'kp-gallery-download-button';

    const GALLERY_SELECTOR =
        '.m6QErb.DxyBCb.kA9KIf.dS8AEf.XiKgde';

    /*
     * ============================================================
     * UTILITY FUNCTIONS
     * ============================================================
     */

    function safeFilename(name) {
        return name
            .replace(/[<>:"/\\|?*]/g, '_')
            .replace(/\s+/g, '_')
            .substring(0, 100);
    }

    function cleanImageUrl(url) {
        if (!url) {
            return null;
        }

        // Decode HTML entities
        url = url.replace(/&amp;/g, '&');

        /*
         * Remove Google Maps thumbnail parameters.
         *
         * Example:
         * =w406-h406-p-k-no
         *
         * becomes:
         * original Googleusercontent URL
         */
        url = url.replace(/=[^/?#]+$/, '');

        return url;
    }

    /*
     * ============================================================
     * IMAGE URL DETECTION
     * ============================================================
     */

    function getBackgroundImageUrl(element) {
        if (!element) {
            return null;
        }

        const style = element.getAttribute('style') || '';

        const match = style.match(
            /background-image:\s*url\(["']?([^"')]+)["']?\)/i
        );

        if (!match) {
            return null;
        }

        return cleanImageUrl(match[1]);
    }

    /*
     * Get image URL from a REVIEW PHOTO button
     */
    function getReviewImageUrl(photoButton) {
        return getBackgroundImageUrl(photoButton);
    }

    /*
     * Get image URL from a GALLERY PHOTO
     */
    function getGalleryImageUrl(photo) {

        /*
         * Google Maps normally puts the image
         * inside a child element.
         */
        const imageDiv =
            photo.querySelector('[style*="background-image"]');

        if (imageDiv) {
            const url = getBackgroundImageUrl(imageDiv);

            if (url) {
                return url;
            }
        }

        /*
         * Fallback:
         * Check the photo element itself.
         */
        return getBackgroundImageUrl(photo);
    }

    /*
     * ============================================================
     * DOWNLOAD FUNCTION
     * ============================================================
     */

    function downloadImage(url, filename, button) {

        const originalText = button.innerHTML;

        button.innerHTML = '⏳';
        button.disabled = true;

        GM_xmlhttpRequest({
            method: 'GET',
            url: url,
            responseType: 'blob',

            onload: function (response) {

                if (
                    response.status < 200 ||
                    response.status >= 300
                ) {

                    console.error(
                        'Google Maps image download failed:',
                        response.status,
                        url
                    );

                    button.innerHTML = '❌';

                    setTimeout(() => {
                        button.innerHTML = originalText;
                        button.disabled = false;
                    }, 1500);

                    return;
                }

                const blob = response.response;

                const blobUrl =
                    URL.createObjectURL(blob);

                const link =
                    document.createElement('a');

                link.href = blobUrl;
                link.download = filename;

                document.body.appendChild(link);

                link.click();

                link.remove();

                setTimeout(() => {
                    URL.revokeObjectURL(blobUrl);
                }, 5000);

                button.innerHTML = '✓';

                setTimeout(() => {
                    button.innerHTML = originalText;
                    button.disabled = false;
                }, 1000);
            },

            onerror: function (error) {

                console.error(
                    'Google Maps image download error:',
                    error
                );

                button.innerHTML = '❌';

                setTimeout(() => {
                    button.innerHTML = originalText;
                    button.disabled = false;
                }, 1500);
            }
        });
    }

    /*
     * ============================================================
     * REVIEW PHOTO BUTTON
     * ============================================================
     */

    function addReviewDownloadButton(
        review,
        photoButton,
        index,
        reviewer
    ) {

        /*
         * Create a unique marker on the photo button
         * so the same button is never added twice.
         */
        if (
            photoButton.querySelector(
                '.' + REVIEW_BUTTON_CLASS
            )
        ) {
            return;
        }

        /*
         * Create button.
         */
        const button =
            document.createElement('button');

        button.className =
            REVIEW_BUTTON_CLASS;

        button.type = 'button';

        button.innerHTML =
            `⬇ ${index + 1}`;

        button.title =
            `Download Photo ${index + 1}`;

        Object.assign(button.style, {

            padding: '7px 14px',

            border: 'none',

            borderRadius: '6px',

            background: '#1a73e8',

            color: '#fff',

            fontSize: '13px',

            fontWeight: '600',

            cursor: 'pointer',

            lineHeight: '18px'

        });

        /*
         * Hover.
         */
        button.addEventListener(
            'mouseenter',
            () => {

                button.style.background =
                    '#1557b0';
            }
        );

        button.addEventListener(
            'mouseleave',
            () => {

                button.style.background =
                    '#1a73e8';
            }
        );

        /*
         * Download.
         */
        button.addEventListener(
            'click',
            function (event) {

                event.preventDefault();
                event.stopPropagation();

                /*
                 * Get URL again at click time.
                 */
                const url =
                    getReviewImageUrl(photoButton);

                if (!url) {

                    alert(
                        `Could not find Photo ${index + 1}`
                    );

                    return;
                }

                const filename =
                    `${reviewer}_photo_${index + 1}.jpg`;

                downloadImage(
                    url,
                    filename,
                    button
                );
            }
        );

        /*
         * Put the button inside a small wrapper.
         */
        const wrapper =
            document.createElement('span');

        wrapper.className =
            'kp-review-single-download';

        wrapper.style.display =
            'inline-block';

        wrapper.appendChild(button);

        /*
         * Mark the photo button as processed.
         */
        photoButton.appendChild(wrapper);
    }

    /*
     * ============================================================
     * PROCESS REVIEW
     * ============================================================
     */

    function processReview(review) {

        /*
         * Prevent duplicate review containers.
         */
        if (
            review.querySelector(
                '.kp-individual-download-container'
            )
        ) {
            return;
        }

        const photoButtons =
            review.querySelectorAll(
                'button.Tya61d[data-photo-index]'
            );

        if (!photoButtons.length) {
            return;
        }

        /*
         * Get reviewer name.
         */
        let reviewer =
            'google_maps_review';

        const reviewerElement =
            review.querySelector(
                '[class*="d4r55"]'
            );

        if (reviewerElement) {

            reviewer =
                reviewerElement.textContent.trim();
        }

        reviewer =
            safeFilename(reviewer);

        /*
         * Container underneath review photos.
         */
        const container =
            document.createElement('div');

        container.className =
            'kp-individual-download-container';

        Object.assign(container.style, {

            display: 'flex',

            flexWrap: 'wrap',

            gap: '8px',

            marginTop: '8px',

            marginBottom: '4px',

            padding: '0 8px'

        });

        /*
         * Create one button for every photo.
         */
        photoButtons.forEach(
            (photoButton, index) => {

                /*
                 * We don't append directly to the photo.
                 * We put the buttons underneath the
                 * review photo gallery.
                 */
                const button =
                    document.createElement('button');

                button.type = 'button';

                button.className =
                    REVIEW_BUTTON_CLASS;

                button.innerHTML =
                    `⬇ ${index + 1}`;

                button.title =
                    `Download Photo ${index + 1}`;

                Object.assign(button.style, {

                    padding: '7px 14px',

                    border: 'none',

                    borderRadius: '6px',

                    background: '#1a73e8',

                    color: '#fff',

                    fontSize: '13px',

                    fontWeight: '600',

                    cursor: 'pointer',

                    lineHeight: '18px'

                });

                button.addEventListener(
                    'mouseenter',
                    () => {
                        button.style.background =
                            '#1557b0';
                    }
                );

                button.addEventListener(
                    'mouseleave',
                    () => {
                        button.style.background =
                            '#1a73e8';
                    }
                );

                button.addEventListener(
                    'click',
                    function (event) {

                        event.preventDefault();
                        event.stopPropagation();

                        /*
                         * Get URL at click time.
                         */
                        const url =
                            getReviewImageUrl(
                                photoButton
                            );

                        if (!url) {

                            alert(
                                `Could not find Photo ${index + 1}`
                            );

                            return;
                        }

                        const filename =
                            `${reviewer}_photo_${index + 1}.jpg`;

                        downloadImage(
                            url,
                            filename,
                            button
                        );
                    }
                );

                container.appendChild(button);
            }
        );

        /*
         * Put controls underneath review photos.
         */
        const photoContainer =
            photoButtons[0].parentElement;

        if (
            photoContainer &&
            photoContainer.parentElement
        ) {

            photoContainer.parentElement.appendChild(
                container
            );

        } else {

            review.appendChild(container);
        }
    }

    /*
     * ============================================================
     * GALLERY PHOTO BUTTON
     * ============================================================
     */

    function addGalleryDownloadButton(
        photo,
        index
    ) {

        /*
         * Prevent duplicate buttons.
         */
        if (
            photo.querySelector(
                '.' + GALLERY_BUTTON_CLASS
            )
        ) {
            return;
        }

        /*
         * Make photo position relative.
         */
        if (
            getComputedStyle(photo).position ===
            'static'
        ) {

            photo.style.position =
                'relative';
        }

        /*
         * Create button.
         */
        const button =
            document.createElement('button');

        button.className =
            GALLERY_BUTTON_CLASS;

        button.type = 'button';

        button.innerHTML =
            `⬇ ${index + 1}`;

        button.title =
            `Download Photo ${index + 1}`;

        Object.assign(button.style, {

            position: 'absolute',

            bottom: '10px',

            right: '10px',

            zIndex: '999999',

            padding: '7px 11px',

            border: 'none',

            borderRadius: '6px',

            background: '#1a73e8',

            color: '#ffffff',

            fontSize: '13px',

            fontWeight: '600',

            fontFamily: 'Arial, sans-serif',

            cursor: 'pointer',

            boxShadow:
                '0 2px 6px rgba(0,0,0,0.4)',

            lineHeight: '18px',

            opacity: '0.95'

        });

        /*
         * Hover.
         */
        button.addEventListener(
            'mouseenter',
            function () {

                button.style.background =
                    '#1557b0';

                button.style.opacity =
                    '1';
            }
        );

        button.addEventListener(
            'mouseleave',
            function () {

                button.style.background =
                    '#1a73e8';

                button.style.opacity =
                    '0.95';
            }
        );

        /*
         * Download.
         */
        button.addEventListener(
            'click',
            function (event) {

                event.preventDefault();
                event.stopPropagation();

                const url =
                    getGalleryImageUrl(photo);

                if (!url) {

                    alert(
                        'Could not find image URL.'
                    );

                    return;
                }

                console.log(
                    'Google Maps image:',
                    url
                );

                const filename =
                    `google_maps_photo_${index + 1}.jpg`;

                downloadImage(
                    url,
                    filename,
                    button
                );
            }
        );

        photo.appendChild(button);
    }

    /*
     * ============================================================
     * PROCESS GALLERY
     * ============================================================
     */

    function processGallery(gallery) {

        const photos =
            gallery.querySelectorAll(
                'a[data-photo-index]'
            );

        photos.forEach(
            (photo, index) => {

                /*
                 * Google Maps photo-index may not
                 * always match DOM position.
                 */
                const photoIndex =
                    parseInt(
                        photo.dataset.photoIndex ||
                        index,
                        10
                    );

                addGalleryDownloadButton(
                    photo,
                    photoIndex
                );
            }
        );
    }

    /*
     * ============================================================
     * MAIN SCAN
     * ============================================================
     */

    let scanScheduled = false;

    function scanPage() {

        scanScheduled = false;

        /*
         * ----------------------------------------
         * REVIEW PHOTOS
         * ----------------------------------------
         */

        const reviews =
            document.querySelectorAll(
                '[data-review-id]'
            );

        reviews.forEach(
            (review) => {

                const photos =
                    review.querySelectorAll(
                        'button.Tya61d[data-photo-index]'
                    );

                if (photos.length) {

                    processReview(review);
                }
            }
        );

        /*
         * ----------------------------------------
         * GALLERY PHOTOS
         * ----------------------------------------
         */

        const galleries =
            document.querySelectorAll(
                GALLERY_SELECTOR
            );

        galleries.forEach(
            processGallery
        );

        /*
         * ----------------------------------------
         * FALLBACK
         * ----------------------------------------
         */

        const galleryPhotos =
            document.querySelectorAll(
                'a[data-photo-index]'
            );

        galleryPhotos.forEach(
            (photo) => {

                if (
                    photo.querySelector(
                        '[style*="background-image"]'
                    )
                ) {

                    const index =
                        parseInt(
                            photo.dataset.photoIndex ||
                            '0',
                            10
                        );

                    addGalleryDownloadButton(
                        photo,
                        index
                    );
                }
            }
        );
    }

    /*
     * ============================================================
     * THROTTLED SCANNING
     * ============================================================
     *
     * Google Maps changes its DOM constantly.
     *
     * Instead of running scanPage() for every single
     * DOM mutation, schedule only one scan per frame.
     */

    function scheduleScan() {

        if (scanScheduled) {
            return;
        }

        scanScheduled = true;

        requestAnimationFrame(
            scanPage
        );
    }

    /*
     * ============================================================
     * SINGLE MUTATION OBSERVER
     * ============================================================
     */

    const observer =
        new MutationObserver(
            function () {

                scheduleScan();

            }
        );

    observer.observe(
        document.body,
        {
            childList: true,
            subtree: true
        }
    );

    /*
     * ============================================================
     * INITIAL SCAN
     * ============================================================
     */

    scanPage();

})();
