
/*
 * Moonlander - retro lander physics
 * Main engine: UP ARROW
 * Attitude RCS: LEFT / RIGHT ARROWS
 * Translation RCS: A / D
 *
 * Main fuel and RCS fuel are independent.
 * Automatic escape occurs when either tank is empty.
 */

Lander = function () {
    var vel = this.vel = new Vector2(0, 0);
    var pos = this.pos = new Vector2(0, 0);
    var bottomLeft = this.bottomLeft = new Vector2(0, 0);
    var bottomRight = this.bottomRight = new Vector2(0, 0);
    var thrustVec = new Vector2(0, 0);

    var gravity = 0.0005;
    var thrustAcceleration = 0.0015;
    var rcsAcceleration = 0.00032;
    var thrustBuild = 0;
    var topSpeed = 0.35;
    var drag = 0.9997;
    var bouncing = 0;
    var exploding = false;
    var targetRotation = -90;
    var angularVelocity = 0;
    var rotationJet = 0;
    var lateralJet = 0;
    var counter = 0;

    // Emergency escape animation state.
    var escapeX = 0;
    var escapeY = 0;
    var escapeVelX = 0;
    var escapeVelY = 0;
    var escapeFrames = 0;

    this.rotation = 0;
    this.thrusting = 0;
    this.altitude = 0;
    this.active = true;
    this.fuel = 0;
    this.rcsFuel = 400;
    this.escapeTriggered = false;
    this.escapeComplete = false;
    this.scale = 0.8;
    this.left = 0;
    this.right = 0;
    this.bottom = 0;
    this.top = 0;
    this.colour = '#a4ffb5';
    this.thrustLevel = 0;
    this.rcsFuelUse = 0;

    var shapes = this.shapes = [];
    var shapePos = this.shapePos = [];
    var shapeVels = this.shapeVels = [];

    this.reset = function () {
        vel.reset(0.415, 0);
        pos.reset(110, 150);
        this.rotation = targetRotation = -90;
        angularVelocity = 0;
        thrustBuild = 0;
        bouncing = 0;
        this.active = true;
        exploding = false;
        rotationJet = lateralJet = 0;
        this.thrusting = 0;

        this.escapeTriggered = false;
        this.escapeComplete = false;
        escapeX = escapeY = 0;
        escapeVelX = escapeVelY = 0;
        escapeFrames = 0;

        for (var i = 0; i < shapePos.length; i++) {
            shapePos[i].reset(0, 0);
        }
    };

    // Rotation RCS consumes only RCS fuel.
    this.rotate = function (direction) {
        if (!this.active || this.rcsFuel <= 0) return;

        this.rcsFuel -= 0.06;
        if (this.rcsFuel < 0) this.rcsFuel = 0;

        angularVelocity += direction * 0.055;
        angularVelocity = clamp(angularVelocity, -1.8, 1.8);
        targetRotation = this.rotation;
        rotationJet = direction;
    };

    this.setRotation = function (angle) {
        if (!this.active || this.rcsFuel <= 0) return;

        targetRotation = clamp(angle, -90, 90);
    };

    // Main engine consumes only main fuel.
    this.thrust = function (power) {
        if (!this.active || this.fuel <= 0) {
            this.thrusting = 0;
            return;
        }

        this.thrusting = clamp(power, 0, 1);
    };

    // Kept for compatibility with the existing game code.
    // There is deliberately no manual abort control.
    this.abort = function () {};

    this.startEscape = function () {
        if (this.escapeTriggered) return;

        this.escapeTriggered = true;
        this.active = false;
        this.thrusting = 0;
        thrustBuild = 0;

        // Cabin separates and launches upward.
        escapeX = 0;
        escapeY = 0;
        escapeVelX = vel.x * 0.2;
        escapeVelY = -0.32;
        escapeFrames = 0;

        rotationJet = 0;
        lateralJet = 0;
        angularVelocity = 0;
    };

    this.update = function () {
        counter++;

        if (exploding) this.updateShapesAnimation();

        // Animate the detached escape cabin.
        if (this.escapeTriggered && !this.escapeComplete) {
            escapeFrames++;

            escapeX += escapeVelX;
            escapeY += escapeVelY;
            escapeVelY -= 0.0015;

            if (escapeFrames >= 120) {
                this.escapeComplete = true;
            }

            setThrustVolume(0);
            return;
        }

        if (!this.active) {
            if (bouncing > 0) {
                pos.y += Math.sin(bouncing) * 0.07;
                bouncing -= Math.PI / 20;
            }
            return;
        }

        // Automatic emergency escape if either fuel supply is exhausted.
        if (this.fuel <= 0 || this.rcsFuel <= 0) {
            this.fuel = Math.max(0, this.fuel);
            this.rcsFuel = Math.max(0, this.rcsFuel);
            this.startEscape();
            return;
        }

        // Attitude control.
        var angleError = targetRotation - this.rotation;

        if (Math.abs(angleError) > 0.5) {
            angularVelocity += clamp(angleError * 0.0015, -0.035, 0.035);
        }

        angularVelocity *= 0.985;
        this.rotation += angularVelocity;

        if (this.rotation > 90) {
            this.rotation = 90;
            angularVelocity = Math.min(0, angularVelocity);
        }

        if (this.rotation < -90) {
            this.rotation = -90;
            angularVelocity = Math.max(0, angularVelocity);
        }

        // Main engine.
        if (this.fuel <= 0) {
            this.thrusting = 0;
        }

        thrustBuild += (this.thrusting - thrustBuild) * 0.2;

        if (thrustBuild > 0) {
            thrustVec.reset(0, -thrustAcceleration * thrustBuild);
            thrustVec.rotate(this.rotation);
            vel.plusEq(thrustVec);

            this.fuel -= 0.2 * thrustBuild;
            if (this.fuel < 0) this.fuel = 0;
        }

        // Translation RCS uses its own separate fuel tank.
        var rcsInput = 0;

        if (typeof KeyTracker !== 'undefined') {
            if (KeyTracker.isKeyDown('A')) rcsInput -= 1;
            if (KeyTracker.isKeyDown('D')) rcsInput += 1;
        }

        lateralJet += (rcsInput - lateralJet) * 0.45;

        if (rcsInput !== 0 && this.rcsFuel > 0) {
            vel.x += rcsInput * rcsAcceleration;
            this.rcsFuel -= 0.035;

            if (this.rcsFuel < 0) this.rcsFuel = 0;
        }

        // Check again after fuel consumption.
        if (this.fuel <= 0 || this.rcsFuel <= 0) {
            this.startEscape();
            return;
        }

        pos.plusEq(vel);
        vel.x *= drag;
        vel.y += gravity;

        if (vel.y > topSpeed) vel.y = topSpeed;
        else if (vel.y < -topSpeed) vel.y = -topSpeed;

        this.left = pos.x - (10 * this.scale);
        this.right = pos.x + (10 * this.scale);
        this.bottom = pos.y + (14 * this.scale);
        this.top = pos.y - (5 * this.scale);

        bottomLeft.reset(this.left, this.bottom);
        bottomRight.reset(this.right, this.bottom);

        rotationJet *= 0.78;
        lateralJet *= 0.82;

        setThrustVolume(Math.min(1, thrustBuild));

        this.thrustLevel = thrustBuild;
        this.rcsFuelUse = Math.abs(lateralJet);
    };

    this.render = function (c, viewScale) {
        c.save();
        c.translate(pos.x, pos.y);
        c.scale(this.scale, this.scale);
        c.rotate(this.rotation * Math.PI / 180);

        c.lineWidth = 1 / (this.scale * viewScale);
        c.strokeStyle = this.colour;
        c.shadowColor = '#55ff88';
        c.shadowBlur = 7;

        c.beginPath();
        this.renderShapes(c);
        c.stroke();

        // Detached cabin.
        if (this.escapeTriggered) {
            c.save();
            c.translate(escapeX, escapeY);
            c.beginPath();
            c.moveTo(2.6, -5);
            c.lineTo(5, -2.6);
            c.lineTo(5, 2.6);
            c.lineTo(2.6, 5);
            c.lineTo(-2.6, 5);
            c.lineTo(-5, 2.6);
            c.lineTo(-5, -2.6);
            c.lineTo(-2.6, -5);
            c.closePath();
            c.stroke();

            // Small cabin window.
            c.beginPath();
            c.rect(-2, -2, 4, 2);
            c.stroke();
            c.restore();
        }

        // Main engine plume.
        if (thrustBuild > 0.04 && this.active) {
            var flameLength = 11 + Math.min(thrustBuild, 1) * 19 *
                (0.8 + ((counter >> 1) % 3) * 0.2);

            c.beginPath();
            c.moveTo(-3, 11);
            c.lineTo(0, flameLength);
            c.lineTo(3, 11);
            c.strokeStyle = '#c4ffd0';
            c.lineWidth = 1.4 / (this.scale * viewScale);
            c.stroke();

            c.beginPath();
            c.moveTo(-1.5, 12);
            c.lineTo(0, flameLength * 0.78);
            c.lineTo(1.5, 12);
            c.strokeStyle = '#45ff83';
            c.stroke();
        }

        // Translation RCS jets.
        if (Math.abs(lateralJet) > 0.08 && this.active) {
            c.strokeStyle = '#baffc8';
            c.lineWidth = 1.1 / (this.scale * viewScale);
            c.beginPath();

            if (lateralJet > 0) {
                c.moveTo(-7, -1);
                c.lineTo(-14 - Math.random() * 3, -1);
                c.moveTo(-7, 2);
                c.lineTo(-12 - Math.random() * 2, 2);
            } else {
                c.moveTo(7, -1);
                c.lineTo(14 + Math.random() * 3, -1);
                c.moveTo(7, 2);
                c.lineTo(12 + Math.random() * 2, 2);
            }

            c.stroke();
        }

        // Attitude-control RCS jets.
        if (Math.abs(rotationJet) > 0.08 && this.active) {
            c.strokeStyle = '#a4ffb5';
            c.lineWidth = 1.2 / (this.scale * viewScale);
            c.beginPath();

            if (rotationJet > 0) {
                c.moveTo(-7, -4);
                c.lineTo(-13, -8);
                c.moveTo(7, 4);
                c.lineTo(13, 8);
            } else {
                c.moveTo(7, -4);
                c.lineTo(13, -8);
                c.moveTo(-7, 4);
                c.lineTo(-13, 8);
            }

            c.stroke();
        }

        c.restore();
    };

    this.crash = function () {
        this.rotation = targetRotation = 0;
        this.active = false;
        exploding = true;
        thrustBuild = 0;
    };

    this.land = function () {
        this.active = false;
        thrustBuild = 0;
    };

    this.makeBounce = function () {
        bouncing = Math.PI * 2;
    };

    this.defineShape = function () {
        var m = 'm', l = 'l', r = 'r', cp = 'cp';
        var shape = [];
        var min = 2.6, max = 5;

        shape.push(
            m, min, -max,
            l, max, -min,
            l, max, min,
            l, min, max,
            l, -min, max,
            l, -max, min,
            l, -max, -min,
            l, -min, -max,
            cp
        );

        shapes.push(shape);
        shapeVels.push(new Vector2(1, -2.5));

        shapes.push([r, -6, 5, 12, 2]);
        shapeVels.push(new Vector2(2, -1.5));

        shape = [];
        shape.push(m, -5, 7.5, l, -9, 13, m, -11, 13, l, -7, 13);
        shapes.push(shape);
        shapeVels.push(new Vector2(0, -3));

        shape = [];
        shape.push(m, 5, 7.5, l, 9, 13, m, 11, 13, l, 7, 13);
        shapes.push(shape);
        shapeVels.push(new Vector2(3, -1));

        shape = [];
        shape.push(m, -3, 7.5, l, -5, 12, l, -4.5, 13);
        shapes.push(shape);
        shapeVels.push(new Vector2(1, -1));

        shape = [];
        shape.push(m, 3, 7.5, l, 5, 12, l, 4.5, 13);
        shapes.push(shape);
        shapeVels.push(new Vector2(2.5, -1));

        shape = [];
        shape.push(m, 4, 11, l, -4, 11);
        shapes.push(shape);
        shapeVels.push(new Vector2(2, -0.5));

        for (var i = 0; i < shapes.length; i++) {
            shapePos.push(new Vector2(0, 0));
        }
    };

    this.defineShape();

    this.updateShapesAnimation = function () {
        if (!exploding) return;

        for (var i = 0; i < shapePos.length; i++) {
            shapePos[i].plusEq(shapeVels[i]);
        }
    };

    this.renderShapes = function (c) {
        for (var i = 0; i < shapes.length; i++) {
            // Shape 0 is the cabin; hide it on the original craft after escape.
            if (i === 0 && this.escapeTriggered) continue;

            var s = shapes[i].slice(0);
            c.save();
            c.translate(shapePos[i].x, shapePos[i].y);

            while (s.length > 0) {
                var cmd = s.shift();

                switch (cmd) {
                    case 'm':
                        c.moveTo(s.shift(), s.shift());
                        break;
                    case 'l':
                        c.lineTo(s.shift(), s.shift());
                        break;
                    case 'cp':
                        c.closePath();
                        break;
                    case 'r':
                        c.rect(s.shift(), s.shift(), s.shift(), s.shift());
                        break;
                    default:
                        console.log('bad lander shape command');
                }
            }

            c.restore();
        }
    };

    this.reset();
};
