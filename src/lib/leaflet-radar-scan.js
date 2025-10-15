(function (window, document, undefined) {
    'use strict';

    if (typeof L === 'undefined') {
        throw new Error('Leaflet must be loaded before L.RadarScan');
    }

    L.RadarScan = L.Layer.extend({
        
        options: {
            // basic configuration
            center: null,
            radius: 1000,
            speed: 60,

            // classic radar style
            classicMode: true,
            showGrid: true,
            showRangeRings: false,
            showBearingLines: false,

            // scan effect
            sweepAngle: 60,
            fadeTrail: true,
            trailLength: 90, // trail length (degrees)

            // grid configuration
            rangeRings: 4,
            bearingLines: 8,

            // color theme
            radarColor: '#00ff00',
            backgroundColor: 'rgba(0, 20, 0, 0.9)',
            gridOpacity: 0.3,
            sweepOpacity: 0.6,

            // sweep beam style configuration
            sweepOptions: {
                color: '#00ff00',
                opacity: 0.6,
                // gradient configuration
                gradient: {
                    enabled: true,
                    centerOpacity: 0.8,
                    edgeOpacity: 0,
                    // gradient type: 'radial' or 'linear'
                    type: 'radial'
                },
                // trail effect
                trail: {
                    enabled: true,
                    length: 90, // trail length (degrees)
                    opacity: 0.3
                }
            },

            // animation configuration
            animationDuration: 3000, // Full rotation scan time (milliseconds)

            // Outer circle (background circle) style configuration
            backgroundCircleOptions: {
                fill: 'rgba(127, 175, 247, 0.54)',
                stroke: '#00ff00',
                strokeWidth: 2,
                strokeDasharray: null, // Dashed line style, e.g., '5,5'
                opacity: 0.4,
                radius: 45 // Radius as a percentage relative to the SVG
            },

            // Concentric circles style configuration
            rangeRingOptions: {
                stroke: '#00ff00',
                strokeWidth: 1,
                strokeDasharray: null,// Dashed line style, e.g., '3,3'
                opacity: 0.6,
                fill: 'none',
                // Different styles can be set for each circle individually
                individualStyles: null // Array format: [{stroke: '#ff0000'}, {stroke: '#00ff00'}]
            },

            // Azimuth line style configuration
            bearingLineOptions: {
                stroke: '#00ff00',
                strokeWidth: 1,
                strokeDasharray: null, // Dashed line style, e.g., '2,2'
                opacity: 0.5,
                // Line length configuration
                innerRadius: 5, // Inner radius percentage
                outerRadius: 45, // Outer radius percentage
                // Different styles can be set for each line individually
                individualStyles: null // Array format: [{stroke: '#ff0000'}, {stroke: '#00ff00'}]
            },

            // Center point style configuration
            centerPointOptions: {
                fill: '#00ff00',
                stroke: null,
                strokeWidth: 0,
                radius: 3,
                opacity: 1,
                // Glow effect
                glow: {
                    enabled: true,
                    color: '#00ff00',
                    blur: 5,
                    spread: 0
                },
                // Pulse effect
                pulse: {
                    enabled: false,
                    duration: 2000,
                    minOpacity: 0.3,
                    maxOpacity: 1
                }
            },

            // Data point configuration
            pointOptions: {
                color: '#00ff00',
                radius: 4,
                weight: 2,
                opacity: 1,
                fillColor: '#00ff00',
                fillOpacity: 0.8
            },

            // Pulse effect
            pulseOptions: {
                enabled: true,
                duration: 1500,
                maxRadius: 15,
                color: '#ffff00'
            }
        },

        initialize: function (options) {
            // Set default options first
            L.setOptions(this, options);
            
            this.options.pane = options.pane || 'overlayPane'; // PATCH: Hỗ trợ pane tùy chỉnh
            
            if (!this.options.center) {
                throw new Error('RadarScan requires a center point');
            }
            
            // If radarColor is set, apply it to all related color configurations
            if (this.options.radarColor) {
                this._applyRadarColor(this.options.radarColor);
            }
            
            // Internal state
            this._isScanning = false;
            this._currentAngle = 0;
            this._animationId = null;
            this._lastTime = 0;
            
            // Layer component
            this._radarGroup = null;
            this._svgElement = null;
            this._sweepElement = null;
            this._gridGroup = null;
            this._dataPoints = [];
            
            // SVG namespace
            this._svgNS = 'http://www.w3.org/2000/svg';
        },

        onAdd: function (map) {
            this._map = map;
            
            // Create a layer group
            this._radarGroup = L.layerGroup().addTo(map);
            
            // Create SVG overlay layer
            this._createSVGOverlay();
            
            // Initialize radar elements
            this._initRadarElements();
            
            // Bind map events
            map.on('move zoom', this._updatePosition, this);
            
            return this;
        },

        onRemove: function (map) {
            this.stopScan();
            this._stopCenterPointPulse();

            if (this._radarGroup) {
                map.removeLayer(this._radarGroup);
                this._radarGroup = null;
            }

            // Clean up references
            this._centerPoint = null;
            this._backgroundCircle = null;
            this._gridGroup = null;
            this._sweepElement = null;
            this._svgElement = null;
            this._svgOverlay = null;

            map.off('move zoom', this._updatePosition, this);
            this._map = null;

            return this;
        },

        _createSVGOverlay: function () {
            // Calculate the bounds of the SVG overlay layer
            this._updateBounds();

            // Create SVG element
            this._svgElement = document.createElementNS(this._svgNS, 'svg');
            this._svgElement.style.pointerEvents = 'none';
            this._svgElement.setAttribute('viewBox', '0 0 100 100');
            this._svgElement.setAttribute('preserveAspectRatio', 'xMidYMid meet');

            // Create SVG overlay layer with custom pane
            this._svgOverlay = L.svgOverlay(this._svgElement, this._bounds, {
                opacity: 1,
                interactive: false,
                pane: this.options.pane // PATCH: Sử dụng pane tùy chỉnh cho SVG overlay
            }).addTo(this._radarGroup);
        },

        _updateBounds: function () {
            // Calculate more precise bounds based on the current map zoom level
            const center = L.latLng(this.options.center);
            const map = this._map;

            if (!map) {
                // If the map is not initialized yet, use default calculation
                const radiusInDegrees = this.options.radius / 111320;
                this._bounds = L.latLngBounds(
                    [center.lat - radiusInDegrees, center.lng - radiusInDegrees],
                    [center.lat + radiusInDegrees, center.lng + radiusInDegrees]
                );
                return;
            }

            // Use the map's projection system to calculate precise bounds
            const centerPoint = map.latLngToLayerPoint(center);
            const zoom = map.getZoom();

            // Calculate pixel radius based on zoom level
            const metersPerPixel = 40075016.686 * Math.abs(Math.cos(center.lat * Math.PI / 180)) / Math.pow(2, zoom + 8);
            const pixelRadius = this.options.radius / metersPerPixel;

            // Calculate boundary points
            const northPoint = L.point(centerPoint.x, centerPoint.y - pixelRadius);
            const southPoint = L.point(centerPoint.x, centerPoint.y + pixelRadius);
            const westPoint = L.point(centerPoint.x - pixelRadius, centerPoint.y);
            const eastPoint = L.point(centerPoint.x + pixelRadius, centerPoint.y);

            const northLatLng = map.layerPointToLatLng(northPoint);
            const southLatLng = map.layerPointToLatLng(southPoint);
            const westLatLng = map.layerPointToLatLng(westPoint);
            const eastLatLng = map.layerPointToLatLng(eastPoint);

            this._bounds = L.latLngBounds(
                [southLatLng.lat, westLatLng.lng],
                [northLatLng.lat, eastLatLng.lng]
            );
        },

        _initRadarElements: function () {
            // Create defs for gradients
            const defs = document.createElementNS(this._svgNS, 'defs');
            this._svgElement.appendChild(defs);

            // Create sweep gradients
            this._createSweepGradients(defs);

            // Create grid group
            this._gridGroup = document.createElementNS(this._svgNS, 'g');
            this._svgElement.appendChild(this._gridGroup);

            // Create background circle
            this._createBackgroundCircle();

            // Create range rings
            if (this.options.showRangeRings) {
                this._createRangeRings();
            }

            // Create bearing lines
            if (this.options.showBearingLines) {
                this._createBearingLines();
            }

            // Create center point
            this._createCenterPoint();

            // Create sweep sector
            this._createSweepSector();

            // Start pulse if enabled
            if (this.options.centerPointOptions.pulse.enabled) {
                this._startCenterPointPulse();
            }
        },

        _createBackgroundCircle: function () {
            const bgOptions = this.options.backgroundCircleOptions;
            this._backgroundCircle = document.createElementNS(this._svgNS, 'circle');
            this._backgroundCircle.setAttribute('cx', '50');
            this._backgroundCircle.setAttribute('cy', '50');
            this._backgroundCircle.setAttribute('r', bgOptions.radius);
            this._backgroundCircle.setAttribute('fill', bgOptions.fill);
            this._backgroundCircle.setAttribute('stroke', bgOptions.stroke);
            this._backgroundCircle.setAttribute('stroke-width', bgOptions.strokeWidth);
            if (bgOptions.strokeDasharray) {
                this._backgroundCircle.setAttribute('stroke-dasharray', bgOptions.strokeDasharray);
            }
            this._backgroundCircle.setAttribute('opacity', bgOptions.opacity);
            this._gridGroup.appendChild(this._backgroundCircle);
        },

        _createRangeRings: function () {
            const ringOptions = this.options.rangeRingOptions;
            const ringCount = this.options.rangeRings;
            const radiusStep = 45 / ringCount;

            for (let i = 1; i <= ringCount; i++) {
                const radius = i * radiusStep;
                const ring = document.createElementNS(this._svgNS, 'circle');
                ring.setAttribute('cx', '50');
                ring.setAttribute('cy', '50');
                ring.setAttribute('r', radius.toString());

                // Apply common styles
                ring.setAttribute('stroke', ringOptions.stroke);
                ring.setAttribute('stroke-width', ringOptions.strokeWidth);
                if (ringOptions.strokeDasharray) {
                    ring.setAttribute('stroke-dasharray', ringOptions.strokeDasharray);
                }
                ring.setAttribute('opacity', ringOptions.opacity);
                ring.setAttribute('fill', ringOptions.fill);

                // Apply individual styles if available
                if (ringOptions.individualStyles && ringOptions.individualStyles[i-1]) {
                    const indStyle = ringOptions.individualStyles[i-1];
                    for (let key in indStyle) {
                        ring.setAttribute(key, indStyle[key]);
                    }
                }

                this._gridGroup.appendChild(ring);
            }
        },

        _createBearingLines: function () {
            const lineOptions = this.options.bearingLineOptions;
            const lineCount = this.options.bearingLines;
            const angleStep = 360 / lineCount;

            for (let i = 0; i < lineCount; i++) {
                const angle = i * angleStep;
                const line = document.createElementNS(this._svgNS, 'line');
                
                const x1 = 50 + (lineOptions.innerRadius * Math.cos(angle * Math.PI / 180));
                const y1 = 50 + (lineOptions.innerRadius * Math.sin(angle * Math.PI / 180));
                const x2 = 50 + (lineOptions.outerRadius * Math.cos(angle * Math.PI / 180));
                const y2 = 50 + (lineOptions.outerRadius * Math.sin(angle * Math.PI / 180));

                line.setAttribute('x1', x1.toString());
                line.setAttribute('y1', y1.toString());
                line.setAttribute('x2', x2.toString());
                line.setAttribute('y2', y2.toString());

                // Apply common styles
                line.setAttribute('stroke', lineOptions.stroke);
                line.setAttribute('stroke-width', lineOptions.strokeWidth);
                if (lineOptions.strokeDasharray) {
                    line.setAttribute('stroke-dasharray', lineOptions.strokeDasharray);
                }
                line.setAttribute('opacity', lineOptions.opacity);

                // Apply individual styles if available
                if (lineOptions.individualStyles && lineOptions.individualStyles[i]) {
                    const indStyle = lineOptions.individualStyles[i];
                    for (let key in indStyle) {
                        line.setAttribute(key, indStyle[key]);
                    }
                }

                this._gridGroup.appendChild(line);
            }
        },

        _createCenterPoint: function () {
            const centerOptions = this.options.centerPointOptions;
            this._centerPoint = document.createElementNS(this._svgNS, 'circle');
            this._centerPoint.setAttribute('cx', '50');
            this._centerPoint.setAttribute('cy', '50');
            this._centerPoint.setAttribute('r', centerOptions.radius.toString());
            this._centerPoint.setAttribute('fill', centerOptions.fill);
            if (centerOptions.stroke) {
                this._centerPoint.setAttribute('stroke', centerOptions.stroke);
                this._centerPoint.setAttribute('stroke-width', centerOptions.strokeWidth);
            }
            this._centerPoint.setAttribute('opacity', centerOptions.opacity);

            if (centerOptions.glow.enabled) {
                const glowColor = centerOptions.glow.color || centerOptions.fill;
                const blur = centerOptions.glow.blur || 5;
                const spread = centerOptions.glow.spread || 0;
                this._centerPoint.style.filter = `drop-shadow(${spread}px ${spread}px ${blur}px ${glowColor})`;
            }

            this._svgElement.appendChild(this._centerPoint);
        },

        _createSweepSector: function () {
            this._sweepElement = document.createElementNS(this._svgNS, 'path');
            this._sweepElement.setAttribute('fill', 'url(#sweepGradient)');
            this._sweepElement.setAttribute('opacity', this.options.sweepOptions.opacity);
            this._svgElement.appendChild(this._sweepElement);
            this._updateSweepPath();
        },

        _createSweepGradients: function (defs) {
            const sweepOptions = this.options.sweepOptions;

            // Sweep gradient
            if (sweepOptions.gradient.enabled) {
                const sweepGradient = document.createElementNS(this._svgNS, 'radialGradient');
                sweepGradient.setAttribute('id', 'sweepGradient');
                sweepGradient.setAttribute('cx', '50%');
                sweepGradient.setAttribute('cy', '50%');
                sweepGradient.setAttribute('r', '50%');

                const stop1 = document.createElementNS(this._svgNS, 'stop');
                stop1.setAttribute('offset', '0%');
                stop1.setAttribute('stop-color', sweepOptions.color);
                stop1.setAttribute('stop-opacity', sweepOptions.gradient.centerOpacity);

                const stop2 = document.createElementNS(this._svgNS, 'stop');
                stop2.setAttribute('offset', '100%');
                stop2.setAttribute('stop-color', sweepOptions.color);
                stop2.setAttribute('stop-opacity', sweepOptions.gradient.edgeOpacity);

                sweepGradient.appendChild(stop1);
                sweepGradient.appendChild(stop2);

                defs.appendChild(sweepGradient);
            }

            // Trail gradient
            if (sweepOptions.trail.enabled) {
                const trailGradient = document.createElementNS(this._svgNS, 'linearGradient');
                trailGradient.setAttribute('id', 'trailGradient');
                trailGradient.setAttribute('x1', '0%');
                trailGradient.setAttribute('y1', '0%');
                trailGradient.setAttribute('x2', '100%');
                trailGradient.setAttribute('y2', '0%');

                const stop1 = document.createElementNS(this._svgNS, 'stop');
                stop1.setAttribute('offset', '0%');
                stop1.setAttribute('stop-color', sweepOptions.color);
                stop1.setAttribute('stop-opacity', sweepOptions.trail.opacity);

                const stop2 = document.createElementNS(this._svgNS, 'stop');
                stop2.setAttribute('offset', '100%');
                stop2.setAttribute('stop-color', sweepOptions.color);
                stop2.setAttribute('stop-opacity', '0');

                trailGradient.appendChild(stop1);
                trailGradient.appendChild(stop2);

                defs.appendChild(trailGradient);
            }
        },

        _updateSweepPath: function () {
            const centerX = 50;
            const centerY = 50;
            const radius = 50;
            const startAngle = this._currentAngle - this.options.sweepAngle / 2;
            const endAngle = this._currentAngle + this.options.sweepAngle / 2;

            const startX = centerX + radius * Math.cos(startAngle * Math.PI / 180);
            const startY = centerY + radius * Math.sin(startAngle * Math.PI / 180);
            const endX = centerX + radius * Math.cos(endAngle * Math.PI / 180);
            const endY = centerY + radius * Math.sin(endAngle * Math.PI / 180);

            const largeArcFlag = this.options.sweepAngle <= 180 ? '0' : '1';

            const path = `M ${centerX} ${centerY} L ${startX} ${startY} A ${radius} ${radius} 0 ${largeArcFlag} 1 ${endX} ${endY} Z`;

            this._sweepElement.setAttribute('d', path);
        },

        startScan: function () {
            if (this._isScanning) return;
            this._isScanning = true;
            this._lastTime = performance.now();
            this._animationId = requestAnimationFrame(this._animate.bind(this));
            this.fire('scanstart');
        },

        stopScan: function () {
            if (!this._isScanning) return;
            this._isScanning = false;
            cancelAnimationFrame(this._animationId);
            this.fire('scanstop');
        },

        _animate: function (time) {
            if (!this._isScanning) return;

            const deltaTime = time - this._lastTime;
            this._lastTime = time;

            const angleDelta = (360 / this.options.animationDuration) * deltaTime;
            this._currentAngle = (this._currentAngle + angleDelta) % 360;

            this._updateSweepPath();

            this._animationId = requestAnimationFrame(this._animate.bind(this));
        },

        addDataPoint: function (latlng, data, options) {
            options = options || {};
            options.pane = options.pane || 'markerPane';
            
            const marker = L.circleMarker(latlng, this.options.pointOptions).addTo(this._radarGroup);
            marker._data = data;
            this._dataPoints.push(marker);
            return marker;
        },

        removeDataPoint: function (marker) {
            const index = this._dataPoints.indexOf(marker);
            if (index > -1) {
                this._radarGroup.removeLayer(marker);
                this._dataPoints.splice(index, 1);
            }
        },

        clearDataPoints: function () {
            this._dataPoints.forEach(marker => this._radarGroup.removeLayer(marker));
            this._dataPoints = [];
        },

        _startCenterPointPulse: function () {
            const pulse = this.options.centerPointOptions.pulse;
            if (!pulse.enabled) return;

            const animatePulse = () => {
                this._centerPoint.animate([
                    { opacity: pulse.maxOpacity },
                    { opacity: pulse.minOpacity },
                    { opacity: pulse.maxOpacity }
                ], {
                    duration: pulse.duration,
                    iterations: Infinity
                });
            };

            animatePulse();
        },

        _stopCenterPointPulse: function () {
            if (this._centerPoint && this._centerPoint.getAnimations) {
                this._centerPoint.getAnimations().forEach(anim => anim.cancel());
            }
        },

        _updatePosition: function () {
            this._updateBounds();
            if (this._svgOverlay) {
                this._svgOverlay.setBounds(this._bounds);
            }
        },

        updateBackgroundCircleStyle: function (bgOptions) {
            if (!this._backgroundCircle) return;

            // Merge new styles
            Object.assign(this.options.backgroundCircleOptions, bgOptions);

            // Apply styles
            if (bgOptions.fill) this._backgroundCircle.setAttribute('fill', bgOptions.fill);
            if (bgOptions.stroke) this._backgroundCircle.setAttribute('stroke', bgOptions.stroke);
            if (bgOptions.opacity) this._backgroundCircle.setAttribute('opacity', bgOptions.opacity);
            if (bgOptions.strokeWidth) this._backgroundCircle.setAttribute('stroke-width', bgOptions.strokeWidth);

            if (bgOptions.strokeDasharray) {
                this._backgroundCircle.setAttribute('stroke-dasharray', bgOptions.strokeDasharray);
            } else {
                this._backgroundCircle.removeAttribute('stroke-dasharray');
            }
        },

        // Update concentric ring style
        updateRangeRingStyle: function (styleOptions, ringIndex = null) {
            if (!this._gridGroup) return;

            // Merge new styles
            Object.assign(this.options.rangeRingOptions, styleOptions);

            // Recreate concentric rings
            if (this.options.showRangeRings) {
                // Remove existing rings
                const existingRings = this._gridGroup.querySelectorAll('circle');
                existingRings.forEach(ring => ring.remove());

                // Recreate
                this._createRangeRings();
            }
        },

        // Update bearing line style
        updateBearingLineStyle: function (styleOptions, lineIndex = null) {
            if (!this._gridGroup) return;

            // Merge new styles
            Object.assign(this.options.bearingLineOptions, styleOptions);

            // Recreate bearing lines
            if (this.options.showBearingLines) {
                // Remove existing lines
                const existingLines = this._gridGroup.querySelectorAll('line');
                existingLines.forEach(line => line.remove());

                // Recreate
                this._createBearingLines();
            }
        },

        // Update center point style
        updateCenterPointStyle: function (styleOptions) {
            if (!this._centerPoint) return;

            // Stop existing pulse animation
            this._stopCenterPointPulse();

            // Merge new styles
            Object.assign(this.options.centerPointOptions, styleOptions);
            const centerOptions = this.options.centerPointOptions;

            // Apply new styles
            this._centerPoint.setAttribute('fill', centerOptions.fill);
            this._centerPoint.setAttribute('r', centerOptions.radius);

            if (centerOptions.stroke) {
                this._centerPoint.setAttribute('stroke', centerOptions.stroke);
                this._centerPoint.setAttribute('stroke-width', centerOptions.strokeWidth);
            } else {
                this._centerPoint.removeAttribute('stroke');
                this._centerPoint.removeAttribute('stroke-width');
            }

            // Update glow effect
            if (centerOptions.glow && centerOptions.glow.enabled) {
                const glowColor = centerOptions.glow.color || centerOptions.fill;
                const blur = centerOptions.glow.blur || 5;
                const spread = centerOptions.glow.spread || 0;
                this._centerPoint.style.filter = `drop-shadow(${spread}px ${spread}px ${blur}px ${glowColor})`;
            } else {
                this._centerPoint.style.filter = 'none';
            }

            // Set base opacity (if no pulse effect)
            if (!centerOptions.pulse || !centerOptions.pulse.enabled) {
                this._centerPoint.setAttribute('opacity', centerOptions.opacity);
            }

            // Start pulse effect (if enabled)
            if (centerOptions.pulse && centerOptions.pulse.enabled) {
                this._startCenterPointPulse();
            }
        },

        // Update sweep beam style
        updateSweepStyle: function (styleOptions) {
            if (!this._sweepElement) return;

            // Merge new styles
            Object.assign(this.options.sweepOptions, styleOptions);
            const sweepOptions = this.options.sweepOptions;

            // Update sweep element style
            this._sweepElement.setAttribute('opacity', sweepOptions.opacity);

            // Update fill style
            if (sweepOptions.gradient.enabled) {
                this._sweepElement.setAttribute('fill', 'url(#sweepGradient)');
                // Recreate gradient to apply new color
                this._updateSweepGradients();
            } else {
                this._sweepElement.setAttribute('fill', sweepOptions.color);
            }
        },

        _updateSweepGradients: function () {
            // Find existing gradient definitions and update
            const defs = this._svgElement.querySelector('defs');
            if (!defs) return;

            // Remove old gradients
            const oldSweepGradient = defs.querySelector('#sweepGradient');
            const oldTrailGradient = defs.querySelector('#trailGradient');
            if (oldSweepGradient) oldSweepGradient.remove();
            if (oldTrailGradient) oldTrailGradient.remove();

            // Recreate gradients
            this._createSweepGradients(defs);
        },

        // Batch update all styles
        updateAllStyles: function (styleConfig) {
            if (styleConfig.backgroundCircle) {
                this.updateBackgroundCircleStyle(styleConfig.backgroundCircle);
            }

            if (styleConfig.rangeRings) {
                this.updateRangeRingStyle(styleConfig.rangeRings);
            }

            if (styleConfig.bearingLines) {
                this.updateBearingLineStyle(styleConfig.bearingLines);
            }

            if (styleConfig.centerPoint) {
                this.updateCenterPointStyle(styleConfig.centerPoint);
            }

            if (styleConfig.sweep) {
                this.updateSweepStyle(styleConfig.sweep);
            }
        },

        // Get current style configuration
        getStyleConfig: function () {
            return {
                backgroundCircle: this.options.backgroundCircleOptions,
                rangeRings: this.options.rangeRingOptions,
                bearingLines: this.options.bearingLineOptions,
                centerPoint: this.options.centerPointOptions,
                sweep: this.options.sweepOptions
            };
        },

        // Get radar scan bounds
        getBounds: function() {
            // Return if already calculated
            if (this._bounds) {
                return this._bounds;
            }
            
            // If not yet calculated, compute once
            this._updateBounds();
            return this._bounds;
        },

        // Set global radar color
        setRadarColor: function(color) {
            this.options.radarColor = color;
            this._applyRadarColor(color);
            
            // If radar already created, update existing element styles
            if (this._svgElement) {
                this.updateAllStyles({
                    backgroundCircle: { stroke: color },
                    rangeRings: { stroke: color },
                    bearingLines: { stroke: color },
                    centerPoint: {
                        fill: color,
                        glow: { color: color }
                    },
                    sweep: { color: color }
                });
            }
            
            return this;
        },

        // Apply radar color to all related settings
        _applyRadarColor: function(color) {
            // Update sweep beam color
            this.options.sweepOptions.color = color;
            if (this.options.sweepOptions.gradient && this.options.sweepOptions.gradient.enabled) {
                this.options.sweepOptions.gradient.color = color;
            }
            
            // Update background circle color
            this.options.backgroundCircleOptions.stroke = color;
            
            // Update concentric ring color
            this.options.rangeRingOptions.stroke = color;
            
            // Update bearing line color
            this.options.bearingLineOptions.stroke = color;
            
            // Update center point color
            this.options.centerPointOptions.fill = color;
            if (this.options.centerPointOptions.glow && this.options.centerPointOptions.glow.enabled) {
                this.options.centerPointOptions.glow.color = color;
            }
            
            // Update data point color
            this.options.pointOptions.color = color;
            this.options.pointOptions.fillColor = color;
        },

    });

    L.radarScan = function (options) {
        return new L.RadarScan(options);
    };

})(window, document);