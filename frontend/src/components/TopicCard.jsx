function TopicCard({

    title,

    topics,

    color,

    onTopicClick

}) {

    return (

        <div className="topic-card">

            <h2>{title}</h2>

            {

                topics.length === 0 ?

                (

                    <p>No Data</p>

                )

                :

                (

                    <ul>

                        {

                            topics.map(

                                (topic,index)=>(

                                    <li key={index}>
                                        {onTopicClick ? (
                                            <button
                                                className="topic-practice-button"
                                                style={{ color }}
                                                onClick={() => onTopicClick(topic)}
                                            >
                                                Practice {topic} →
                                            </button>
                                        ) : (
                                            <span style={{ color }}>{topic}</span>
                                        )}
                                    </li>

                                )

                            )

                        }

                    </ul>

                )

            }

        </div>

    );

}

export default TopicCard;
