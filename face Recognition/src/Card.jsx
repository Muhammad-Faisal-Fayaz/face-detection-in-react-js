import React from "react";
import image from "./assets/image.png";

export default function Card(props) {
  return (
    <div className="card">
        <div className="image">
          <img src={image} alt="face recognition" />
        </div>
        <div className="discription">
            <h2>This is card component</h2>
          <p>This is a simple card component for face recognition.</p>
        </div>
      
    </div>
  );
}
