import React from 'react';

const About = () => {
  return (
    <div className="max-w-3xl mx-auto space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900 mb-2">The Rural Analytic Centre (TRAC)</h1>
        <p className="text-sm text-gray-500">
          A clearing-house of rural information addressing needs of diverse clients - public, private and civil society.
        </p>
      </div>

      {/* Main Content */}
      <div className="bg-white rounded-lg border border-gray-200 p-6 space-y-6">
        <section>
          <h2 className="text-base font-semibold text-gray-900 mb-2">About the Platform</h2>
          <p className="text-sm text-gray-500 leading-relaxed">
            Through this joint initiative, Sambodhi and TRIF seek to bring rural in the focus and furthering the field of rural analytics for advocacy, positioning and informing. Through high end analytics on contemporary issues, it is envisaged that TRAC will help in shaping the discourse around rural developmental issues.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-gray-900 mb-2">One Stop Solution</h2>
          <p className="text-sm text-gray-500 leading-relaxed">
            With the vision of being a one-stop solution for all development related datasets, TRAC creates an online public data system that offers data analytics and visualization features to users. TRAC houses a vast online database consisting of cross-sectoral information for all levels including national, state, district, sub-district and villages.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-gray-900 mb-2">Good Data, Good Insights, Good Decisions</h2>
          <p className="text-sm text-gray-500 leading-relaxed">
            The primary objective of TRAC is to increase the use and uptake of data through a strong online database and a user-friendly visualization platform. The idea is to bring developmental data to the forefront of the conversation by making analysis and visualization appealing and easier to interpret.
          </p>
        </section>
      </div>
    </div>
  );
};

export default About;
